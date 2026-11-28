import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Heading } from '@/components/ui/Heading';
import { ResponsiveColumns } from '@/components/ui/ResponsiveColumns';
import { colors, spacing } from '@/theme';
import type { AmortizationRow } from '@/utils/amortization';
import { refinanceExpenseLabels, type RefinanceComparison } from '@/utils/refinanceComparison';

export type RefinanceScenario = 'current' | 'offer_1' | 'offer_2' | 'offer_3';

function endDate(date: string, months: number) {
  const start = new Date(date + 'T12:00:00Z');
  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();
  const lastDay = new Date(Date.UTC(year, month + months + 1, 0)).getUTCDate();
  const endOfMonth = day === new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(year, month + months, endOfMonth ? lastDay : Math.min(day, lastDay)),
  ).toLocaleDateString('es-CL', { timeZone: 'UTC' });
}

type Props = {
  comparison: RefinanceComparison;
  date: string;
  format: (value: number) => string;
  onEvent: (
    event: 'scenario_compared' | 'amortization_viewed',
    scenario: RefinanceScenario,
  ) => void;
};

export function RefinanceComparisonResults({ comparison, date, format, onEvent }: Props) {
  const { base, offers } = comparison;
  const [selection, setSelection] = useState(0);
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(24);
  const selected = offers.find(({ id }) => id === selection);
  const loan = selected?.loan ?? base;
  const bestBy = (read: (offer: (typeof offers)[number]) => number) => {
    const best = Math.min(...offers.map(read));
    const tolerance = Math.max(1, Math.abs(best)) * Number.EPSILON * 100;
    return offers
      .filter((offer) => Math.abs(read(offer) - best) <= tolerance)
      .map(({ id }) => 'Oferta ' + id)
      .join(', ');
  };
  const tracks = [
    { label: 'Crédito actual', loan: base },
    ...offers.map(({ id, loan }) => ({ label: 'Oferta ' + id, loan })),
  ];
  const duration = Math.max(...tracks.map(({ loan }) => loan.rows.length));
  const maxBalance = Math.max(...tracks.map(({ loan }) => loan.principal));
  const checkpoints = [
    ...new Set([0, ...[0.25, 0.5, 0.75, 1].map((portion) => Math.ceil(duration * portion))]),
  ];

  function scenario(id: number): RefinanceScenario {
    if (id === 1) return 'offer_1';
    if (id === 2) return 'offer_2';
    if (id === 3) return 'offer_3';
    return 'current';
  }

  function select(id: number) {
    if (selection === id) return;
    setSelection(id);
    setOpen(false);
    setLimit(24);
    onEvent('scenario_compared', scenario(id));
  }

  return (
    <View style={styles.stack}>
      <Heading level={2} style={styles.title}>
        Comparación de refinanciamiento
      </Heading>
      <Text style={styles.text}>
        Los resultados suman los pagos futuros en la moneda del crédito, sin descontarlos a valor
        presente. Una cuota menor puede aumentar el costo total.
      </Text>
      <Card style={styles.stack}>
        <Heading level={3} style={styles.subtitle}>
          Crédito actual
        </Heading>
        <Text>Saldo: {format(base.principal)}</Text>
        <Text>
          Dividendo financiero: {format(base.payment)} · Seguros al mes: {format(base.insurance)}
        </Text>
        <Text>
          Intereses pendientes: {format(base.totalInterest)} · Seguros pendientes:{' '}
          {format(base.insuranceTotal)}
        </Text>
        <Text style={styles.metric}>Costo total: {format(base.totalPaid)}</Text>
        <Text>
          Plazo: {base.rows.length} meses · Término estimado: {endDate(date, base.rows.length)}
        </Text>
        <Text>Última cuota financiera: {format(base.rows.at(-1)?.payment ?? 0)}</Text>
        <Button
          label={selection === 0 ? 'Crédito actual seleccionado' : 'Ver detalle del crédito actual'}
          variant="outline"
          onPress={() => select(0)}
          disabled={selection === 0}
        />
      </Card>
      {offers.length > 1 ? (
        <Card style={styles.stack}>
          <Heading level={3} style={styles.subtitle}>
            Ofertas destacadas por criterio
          </Heading>
          <Text>Menor dividendo financiero: {bestBy(({ loan }) => loan.payment)}</Text>
          <Text>Menor costo total comparable: {bestBy(({ cost }) => cost)}</Text>
          <Text>Menor plazo: {bestBy(({ loan }) => loan.rows.length)}</Text>
          <Text>Mayor ahorro neto: {bestBy(({ netSavings }) => -netSavings)}</Text>
        </Card>
      ) : null}
      <ResponsiveColumns>
        {offers.map((offer) => (
          <Card key={offer.id} style={styles.stack}>
            <Heading level={3} style={styles.subtitle}>
              Oferta {offer.id}
            </Heading>
            <Text style={[styles.metric, offer.netSavings < 0 && styles.warning]}>
              Ahorro neto total: {format(offer.netSavings)}
            </Text>
            <Text>Nuevo capital: {format(offer.loan.principal)}</Text>
            <Text>
              Dividendo financiero: {format(offer.loan.payment)} · Seguros al mes:{' '}
              {format(offer.loan.insurance)}
            </Text>
            <Text>
              Diferencia mensual a favor: {format(offer.monthlyDifference)} con seguros y{' '}
              {format(offer.installmentDifference)} solo dividendo
            </Text>
            <Text>
              Plazo: {offer.loan.rows.length} meses ({offer.termDifference > 0 ? '+' : ''}
              {offer.termDifference})
            </Text>
            <Text>Término estimado: {endDate(date, offer.loan.rows.length)}</Text>
            <Text>Última cuota financiera: {format(offer.loan.rows.at(-1)?.payment ?? 0)}</Text>
            <Text>
              Intereses: {format(offer.loan.totalInterest)} · Seguros totales:{' '}
              {format(offer.loan.insuranceTotal)}
            </Text>
            <Text>
              Gastos al contado: {format(offer.upfront)} · Gastos financiados:{' '}
              {format(offer.financed)}
            </Text>
            {offer.expenses.map(({ amount, financed }, index) =>
              amount > 0 ? (
                <Text key={refinanceExpenseLabels[index]}>
                  {refinanceExpenseLabels[index]}: {format(amount)} (
                  {financed ? 'financiado' : 'al contado'})
                </Text>
              ) : null,
            )}
            {offer.extra > 0 ? (
              <Text>
                Dinero adicional recibido: {format(offer.extra)}. Pagos totales con gastos al
                contado: {format(offer.cost + offer.extra)}.
              </Text>
            ) : null}
            <Text style={styles.metric}>Costo total comparable: {format(offer.cost)}</Text>
            <Text>
              {offer.recovery === null
                ? 'Sin recuperación definitiva de los gastos.'
                : offer.recovery === 0
                  ? 'Punto de equilibrio desde el inicio.'
                  : 'Recuperación definitiva: mes ' + offer.recovery + '.'}
            </Text>
            {offer.monthlyDifference > 0 && offer.netSavings < 0 ? (
              <Text style={styles.warning}>Baja el pago mensual y aumenta el costo total.</Text>
            ) : null}
            <Button
              label={
                selection === offer.id
                  ? 'Oferta ' + offer.id + ' seleccionada'
                  : 'Ver detalle de oferta ' + offer.id
              }
              variant="outline"
              disabled={selection === offer.id}
              onPress={() => select(offer.id)}
            />
          </Card>
        ))}
      </ResponsiveColumns>
      <Card style={styles.stack}>
        <Heading level={3} style={styles.subtitle}>
          Evolución comparativa del saldo
        </Heading>
        {checkpoints.map((month) => (
          <View key={month} style={styles.stack}>
            <Text style={styles.subtitle}>Mes {month}</Text>
            {tracks.map(({ label, loan: track }) => {
              const balance = month === 0 ? track.principal : (track.rows[month - 1]?.balance ?? 0);
              return (
                <View key={label}>
                  <Text>
                    {label}: {format(balance)}
                  </Text>
                  <View style={styles.track} importantForAccessibility="no-hide-descendants">
                    <View style={[styles.bar, { width: `${(balance / maxBalance) * 100}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </Card>
      <Card style={styles.stack}>
        <Heading level={3} style={styles.subtitle}>
          Amortización · {selected ? 'Oferta ' + selected.id : 'Crédito actual'}
        </Heading>
        <Button
          label={open ? 'Ocultar amortización' : 'Mostrar amortización'}
          variant="outline"
          onPress={() => {
            if (!open) onEvent('amortization_viewed', scenario(selection));
            setOpen(!open);
          }}
        />
        {open ? (
          <>
            <Text style={styles.text}>
              La tabla muestra la cuota financiera. Cada importe se redondea por separado.
            </Text>
            <Row cells={['Mes', 'Cuota', 'Capital', 'Interés', 'Saldo']} />
            {loan.rows.slice(0, limit).map((row) => (
              <Row
                key={row.month}
                row={row}
                cells={[
                  String(row.month),
                  format(row.payment),
                  format(row.principal),
                  format(row.interest),
                  format(row.balance),
                ]}
              />
            ))}
            {limit < loan.rows.length ? (
              <Button
                label="Mostrar más meses"
                variant="outline"
                onPress={() => setLimit(limit + 24)}
              />
            ) : null}
          </>
        ) : null}
      </Card>
    </View>
  );
}

function Row({ cells, row }: { cells: string[]; row?: AmortizationRow }) {
  const [month, payment, principal, interest, balance] = cells;
  return (
    <View
      style={styles.row}
      accessible={Boolean(row)}
      accessibilityLabel={
        row
          ? 'Mes ' +
            month +
            '. Cuota ' +
            payment +
            '. Capital ' +
            principal +
            '. Interés ' +
            interest +
            '. Saldo ' +
            balance
          : undefined
      }
    >
      {cells.map((cell, index) => (
        <Text key={index} style={styles.cell}>
          {cell}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  title: { color: colors.primary, fontSize: 20, fontWeight: '700' },
  subtitle: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  metric: { color: colors.primary, fontWeight: '700', fontSize: 16 },
  text: { color: colors.mutedText, lineHeight: 21 },
  warning: { color: colors.danger },
  track: { height: 7, backgroundColor: colors.border, borderRadius: 4, marginTop: 4 },
  bar: { height: 7, backgroundColor: colors.secondary, borderRadius: 4 },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
  },
  cell: { flex: 1, paddingHorizontal: 2, fontSize: 12 },
});
