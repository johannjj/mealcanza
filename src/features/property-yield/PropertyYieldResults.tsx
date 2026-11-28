import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Heading } from '@/components/ui/Heading';
import { ResponsiveColumns } from '@/components/ui/ResponsiveColumns';
import { colors, spacing } from '@/theme';
import { formatCLP } from '@/utils/currency';
import type {
  InvestmentScenario,
  InvestmentScenarioId,
  PropertyYieldResult,
} from '@/utils/propertyYield';
export const scenarioNames = { base: 'Base', conservative: 'Conservador', optimistic: 'Optimista' };

export type InvestmentRun = {
  id: InvestmentScenarioId;
  scenario: InvestmentScenario;
  result: PropertyYieldResult;
};
export type InvestmentQuote = { value: number; date: string; source: string };

type Props = {
  runs: InvestmentRun[];
  quote?: InvestmentQuote;
  usesMarketValue: boolean;
  existing: boolean;
  format: (value: number) => string;
  onEvent: (event: 'scenario_compared' | 'projection_viewed', id: InvestmentScenarioId) => void;
};

function percent(value: number) {
  return (
    value.toLocaleString('es-CL', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + '%'
  );
}

export function PropertyYieldResults({
  runs,
  quote,
  usesMarketValue,
  existing,
  format,
  onEvent,
}: Props) {
  const [selected, select] = useState<InvestmentScenarioId>('base');
  const [projectionOpen, setProjection] = useState(false);
  const [inPesos, setInPesos] = useState(false);
  const active = runs.find(({ id }) => id === selected) ?? runs[0]!;
  const result = active.result;
  const { first } = result;
  const totalYears = result.projected.length;
  const formatOptional = (value: number | null) =>
    value === null ? 'No disponible' : format(value);
  const last = (run: InvestmentRun) => run.result.projected.at(-1)!;
  const maxFlow = Math.max(1, ...runs.map((run) => Math.abs(run.result.first.cash)));

  return (
    <View style={styles.stack}>
      <Heading level={2} style={styles.heading}>
        Resultados · {scenarioNames[selected]}
      </Heading>
      <Text style={styles.copy}>
        Estimación antes de impuestos a la renta. Las contribuciones ingresadas sí cuentan como
        gasto operativo.
      </Text>
      <ResponsiveColumns>
        <Card style={styles.stack}>
          <Heading level={3} style={styles.subheading}>
            Operación de la propiedad
          </Heading>
          <Text>Inversión inicial total estimada: {format(result.initialInvestment)}</Text>
          <Text style={styles.copy}>
            Incluye precio de compra, gastos iniciales y habilitación.
          </Text>
          <Text>Precio de compra: {format(result.originalPrice)}</Text>
          {usesMarketValue ? <Text>Valor comercial actual: {format(result.value)}</Text> : null}
          <Text>Ingreso bruto anual: {format(first.gross)}</Text>
          <Text>Ingreso efectivo después de vacancia: {format(first.income)}</Text>
          <Text>Gastos operacionales anuales: {format(first.expenses)}</Text>
          <Text style={styles.metric}>Ingreso operativo neto: {format(first.noi)}</Text>
          <Text>Rentabilidad bruta: {percent(result.grossYield)}</Text>
          <Text>Rentabilidad neta operativa: {percent(result.netYield)}</Text>
          <Text style={styles.copy}>
            Ambas tasas dividen el ingreso anual correspondiente por el{' '}
            {usesMarketValue ? 'valor comercial actual informado' : 'precio de compra'} (
            {format(result.value)}).
          </Text>
        </Card>
        <Card style={styles.stack}>
          <Heading level={3} style={styles.subheading}>
            Flujo de caja y recuperación
          </Heading>
          <Text>Dividendo financiero regular: {format(result.payment)}</Text>
          <Text>
            Cuotas pagadas en el año 1: {format(first.debtPayment)} · Seguros hipotecarios:{' '}
            {format(first.debtInsurance)}
          </Text>
          <Text style={[styles.metric, first.cash < 0 && styles.negative]}>
            Flujo de caja mensual promedio: {format(first.cash / 12)}
          </Text>
          <Text>Flujo de caja anual: {format(first.cash)}</Text>
          <Text>Capital efectivamente aportado: {formatOptional(result.cashInvested)}</Text>
          <Text>
            Rentabilidad sobre capital aportado:{' '}
            {result.cashOnCash === null ? 'No disponible' : percent(result.cashOnCash)}
          </Text>
          <Text style={styles.copy}>
            Esta tasa y la recuperación usan el efectivo aportado.{' '}
            {existing
              ? 'En una propiedad existente se usa el aporte histórico informado.'
              : 'En una compra equivale a la inversión inicial menos el crédito.'}
          </Text>
          <Text>
            Arriendo mensual de equilibrio:{' '}
            {result.breakEvenRent === null
              ? 'Sin equilibrio con vacancia total'
              : format(result.breakEvenRent)}
          </Text>
          <Text>
            {first.cash <= 0
              ? 'Sin recuperación con el flujo del primer año.'
              : result.payback === null
                ? 'Recuperación no estimable sin capital aportado positivo.'
                : 'Recuperación simple: ' +
                  result.payback.toLocaleString('es-CL', { maximumFractionDigits: 2 }) +
                  ' años si se mantiene el flujo del primer año.'}
          </Text>
        </Card>
      </ResponsiveColumns>
      <Card style={styles.stack}>
        <Heading level={3} style={styles.subheading}>
          Patrimonio y deuda
        </Heading>
        <Text style={styles.metric}>Patrimonio actual estimado: {format(result.equity)}</Text>
        <Text>
          Saldo hipotecario actual: {format(result.balance)} · Deuda sobre{' '}
          {usesMarketValue ? 'valor comercial' : 'precio de compra'}: {percent(result.ltv)}
        </Text>
        <Text>Capital amortizado durante el primer año: {formatOptional(first.amortized)}</Text>
        <Text style={styles.copy}>
          El capital amortizado disminuye la deuda. El patrimonio también cambia con el valor de la
          propiedad. Ninguno de esos movimientos es dinero disponible por arriendo.
        </Text>
        {result.manualDebt ? (
          <Text style={styles.copy}>
            Sin tasa y plazo, el flujo supone que el dividendo informado continúa durante el
            horizonte. El saldo y el patrimonio futuros quedan sin estimar.
          </Text>
        ) : null}
      </Card>
      {quote ? (
        <Card style={styles.stack}>
          <Heading level={3} style={styles.subheading}>
            Equivalencias al valor de la UF
          </Heading>
          <Text>
            UF de referencia: {quote.value.toLocaleString('es-CL', { maximumFractionDigits: 6 })}{' '}
            CLP por UF · {quote.date} · {quote.source}.
          </Text>
          <Text>
            Flujo mensual promedio: {formatCLP((first.cash / 12) * quote.value)} · Patrimonio
            actual: {formatCLP(result.equity * quote.value)}.
          </Text>
          <Text style={styles.copy}>
            Estas equivalencias usan la UF indicada. La proyección en pesos aplica la variación
            anual elegida.
          </Text>
        </Card>
      ) : null}
      <Heading level={2} style={styles.heading}>
        Comparación de escenarios
      </Heading>
      <Text style={styles.copy}>
        Los supuestos son editables en el formulario. Las barras comparan la magnitud del flujo
        anual del primer año.
      </Text>
      <ResponsiveColumns>
        {runs.map((run) => (
          <Card key={run.id} style={styles.stack}>
            <Heading level={3} style={styles.subheading}>
              {scenarioNames[run.id]}
            </Heading>
            <Text>
              Arriendo: {format(run.scenario.rent)} · Vacancia: {percent(run.scenario.vacancy)}
            </Text>
            <Text>Mantención mensual: {format(run.scenario.maintenance)}</Text>
            <Text>Variación anual del valor: {percent(run.scenario.appreciation)}</Text>
            <Text style={[styles.metric, run.result.first.cash < 0 && styles.negative]}>
              Flujo anual: {format(run.result.first.cash)}
            </Text>
            <View style={styles.track} importantForAccessibility="no-hide-descendants">
              <View
                style={[
                  styles.bar,
                  run.result.first.cash < 0 && styles.barNegative,
                  { width: `${(Math.abs(run.result.first.cash) / maxFlow) * 100}%` },
                ]}
              />
            </View>
            <Text>
              Flujo acumulado año {totalYears}: {format(last(run).cumulative)}
            </Text>
            <Text>
              Patrimonio año {totalYears}: {formatOptional(last(run).equity)}
            </Text>
            <Button
              label={
                selected === run.id
                  ? 'Escenario ' + scenarioNames[run.id] + ' seleccionado'
                  : 'Ver escenario ' + scenarioNames[run.id]
              }
              disabled={selected === run.id}
              variant="outline"
              onPress={() => {
                select(run.id);
                onEvent('scenario_compared', run.id);
              }}
            />
          </Card>
        ))}
      </ResponsiveColumns>
      <Card style={styles.stack}>
        <Heading level={2} style={styles.heading}>
          Proyección a {totalYears} años · {scenarioNames[selected]}
        </Heading>
        <Button
          label={projectionOpen ? 'Ocultar proyecciones' : 'Abrir proyecciones'}
          variant="outline"
          onPress={() => {
            if (!projectionOpen) onEvent('projection_viewed', selected);
            setProjection(!projectionOpen);
          }}
        />
        {projectionOpen ? (
          <>
            {quote ? (
              <Button
                label={inPesos ? 'Ver proyección en UF' : 'Ver proyección nominal en CLP'}
                variant="outline"
                onPress={() => setInPesos(!inPesos)}
              />
            ) : null}
            <Text style={styles.copy}>
              {inPesos
                ? 'Pesos nominales. Cada flujo anual se convierte a la UF estimada de fin de ese año y luego se acumula.'
                : quote
                  ? 'Proyección en UF. Las tasas de crecimiento de arriendo, gastos y valor de la propiedad están expresadas en esta unidad.'
                  : 'Proyección en la moneda del cálculo. Las tasas de crecimiento se aplican en esa misma unidad.'}
            </Text>
            {result.projected.map((row) => {
              const values = inPesos ? (row.clp ?? row) : row;
              const render = inPesos ? formatCLP : format;
              const optional = (value: number | null) =>
                value === null ? 'No disponible' : render(value);
              return (
                <View key={row.year} style={styles.year}>
                  <Heading level={3} style={styles.subheading}>
                    Año {row.year}
                  </Heading>
                  {inPesos && row.clp ? (
                    <Text>UF estimada al cierre: {formatCLP(row.clp.uf)}</Text>
                  ) : null}
                  <Text>
                    Ingreso efectivo: {render(values.income)} · Gastos operativos:{' '}
                    {render(values.expenses)}
                  </Text>
                  <Text>
                    Flujo: {render(values.cash)} · Flujo acumulado: {render(values.cumulative)}
                  </Text>
                  <Text>
                    Valor estimado: {render(values.propertyValue)} · Saldo hipotecario:{' '}
                    {optional(values.outstanding)}
                  </Text>
                  <Text>Patrimonio estimado: {optional(values.equity)}</Text>
                </View>
              );
            })}
          </>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  heading: { color: colors.primary, fontWeight: '700', fontSize: 21 },
  subheading: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  metric: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  copy: { color: colors.mutedText, lineHeight: 21 },
  negative: { color: colors.danger },
  track: { height: 8, backgroundColor: colors.border, borderRadius: 4 },
  bar: { height: 8, backgroundColor: colors.secondary, borderRadius: 4 },
  barNegative: { backgroundColor: colors.danger },
  year: { paddingVertical: spacing.sm, borderTopWidth: 1, borderColor: colors.border, gap: 4 },
});
