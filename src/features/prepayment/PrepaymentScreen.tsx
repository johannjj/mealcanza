import { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ToolPageLayout } from '@/components/layout/ToolPageLayout';
import { FormField } from '@/components/forms/FormField';
import { numericInputStyles } from '@/components/forms/numericInputStyles';
import { CalculatorExplainer } from '@/components/results/CalculatorExplainer';
import { PageSeo } from '@/components/seo/PageSeo';
import { AppLink } from '@/components/ui/AppLink';
import { Breadcrumbs, breadcrumbsToSeo } from '@/components/ui/Breadcrumbs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Heading } from '@/components/ui/Heading';
import { ResponsiveColumns } from '@/components/ui/ResponsiveColumns';
import { seoPages } from '@/constants/seo';
import { routes } from '@/navigation/routes';
import { services } from '@/services/container';
import { clearUfCache, getCurrentUf } from '@/services/ufService';
import { colors, spacing } from '@/theme';
import type { UfValue } from '@/types/uf';
import { formatCLP } from '@/utils/currency';
import { formatUF, ufToClp } from '@/utils/uf';
import {
  simulatePrepayment,
  type PrepaymentResult,
  type PrepaymentScenarioId,
} from '@/utils/prepaymentCalculations';

const analytics = services.analyticsRepository;
const breadcrumbs = [
  { label: 'Inicio', href: routes.home },
  { label: 'Vivienda', href: routes.vivienda },
  { label: 'Prepago hipotecario' },
];
const faqs = [
  {
    question: '¿Puedo elegir entre reducir el plazo y reducir el dividendo?',
    answer:
      'Depende de la escritura de tu crédito. Confirma con el acreedor qué alternativas admite y solicita una liquidación de prepago.',
  },
  {
    question: '¿Cuánto cuesta prepagar?',
    answer:
      'Depende del crédito y de su contrato. Ingresa la comisión y los costos incrementales informados por el acreedor. La liquidación puede incluir intereses devengados hasta la fecha efectiva de pago.',
  },
];
const labels: Record<PrepaymentScenarioId, string> = {
  base: 'Seguir pagando',
  lower_payment: 'Reducir dividendo',
  shorter_term: 'Reducir plazo',
  payoff: 'Liquidar el crédito',
};
const example = {
  balance: '2000',
  rate: '4,8',
  years: '10',
  months: '0',
  abono: '400',
  abonoUfQuote: '',
  fee: '6',
  costs: '0',
  insurance: '0',
  date: '',
};
const fields = [
  ['balance', 'Saldo insoluto', 'Capital pendiente justo después de pagar un dividendo.'],
  ['rate', 'Tasa anual (%)', 'Tasa nominal fija de tu crédito.'],
  ['years', 'Años restantes'],
  ['months', 'Meses adicionales', 'Entre 0 y 11 meses.'],
  ['abono', 'Abono a capital'],
  ['fee', 'Comisión de prepago', 'Ingresa la comisión informada por el acreedor.'],
  ['costs', 'Otros costos del prepago'],
  ['insurance', 'Seguros mensuales', 'Se muestran aparte del dividendo.'],
] as const;

type Currency = 'UF' | 'CLP';

function parseAmount(raw: string, optional = false) {
  const value = raw.trim();
  if (!value && optional) return 0;
  if (/^\d+(?:[.,]\d+)?$/.test(value)) return Number(value.replace(',', '.'));
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(value)) {
    return Number(value.replace(/\./g, '').replace(',', '.'));
  }
  return NaN;
}

function parsePesos(raw: string, optional = false) {
  const value = raw.trim();
  if (!value && optional) return 0;
  if (!/^\d+$|^\d{1,3}(?:\.\d{3})+$/.test(value)) return NaN;
  const amount = Number(value.replace(/\./g, ''));
  return Number.isSafeInteger(amount) ? amount : NaN;
}

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function endDate(date: Date, months: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const referenceLastDay = new Date(Date.UTC(year, date.getUTCMonth() + 1, 0)).getUTCDate();
  const day =
    date.getUTCDate() === referenceLastDay ? lastDay : Math.min(lastDay, date.getUTCDate());
  return new Date(Date.UTC(year, month, day)).toLocaleDateString('es-CL', { timeZone: 'UTC' });
}

export function PrepaymentScreen() {
  const [currency, setCurrency] = useState<Currency>('UF');
  const [fieldsValue, setFieldsValue] = useState(example);
  const [abonoInPesos, setAbonoInPesos] = useState(false);
  const [result, setResult] = useState<{
    data: PrepaymentResult;
    currency: Currency;
    date: Date;
    insurance: number;
    abonoUfQuote?: number;
  } | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<PrepaymentScenarioId>('base');
  const [showRows, setShowRows] = useState(false);
  const [rowLimit, setRowLimit] = useState(24);
  const [uf, setUf] = useState<UfValue | null>(null);
  const [ufState, setUfState] = useState<'idle' | 'loading' | 'unavailable'>('idle');
  const started = useRef(false);
  const lastSubmitted = useRef('');

  function start() {
    if (started.current) return;
    started.current = true;
    void analytics.track({ name: 'calculator_started', type: 'prepayment' });
  }

  function edit(key: keyof typeof example, value: string) {
    start();
    setFieldsValue((current) => ({ ...current, [key]: value }));
    setError('');
    setResult(null);
  }

  function changeCurrency(next: Currency) {
    if (currency === next) return;
    start();
    setCurrency(next);
    setAbonoInPesos(false);
    setResult(null);
    setError('');
    setFieldsValue((current) => ({
      ...current,
      balance: '',
      abono: '',
      fee: '',
      costs: '',
      insurance: '',
    }));
  }

  function submit() {
    start();
    const { balance, rate, years, months, abono, fee, costs, insurance, date } = fieldsValue;
    const parseContractAmount = currency === 'CLP' ? parsePesos : parseAmount;
    const principal = parseContractAmount(balance);
    const enteredAbono = abonoInPesos ? parsePesos(abono) : parseContractAmount(abono);
    const abonoUfQuote = abonoInPesos ? parseAmount(fieldsValue.abonoUfQuote) : undefined;
    if (abonoUfQuote !== undefined && (!Number.isFinite(abonoUfQuote) || abonoUfQuote <= 0)) {
      setError('Ingresa un valor de UF en pesos mayor que cero para convertir el abono.');
      return;
    }
    const prepayment = abonoUfQuote === undefined ? enteredAbono : enteredAbono / abonoUfQuote;
    const annualRate = parseAmount(rate);
    const yearsLeft = parseAmount(years, true);
    const extraMonths = parseAmount(months, true);
    const feeAmount = parseContractAmount(fee, true);
    const other = parseContractAmount(costs, true);
    const monthlyInsurance = parseContractAmount(insurance, true);
    const reference = date.trim()
      ? parseDate(date.trim())
      : parseDate(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' }));
    if (!reference || reference.getUTCFullYear() < 1900 || reference.getUTCFullYear() > 2100) {
      setError('Escribe una fecha válida entre 1900 y 2100 con el formato AAAA-MM-DD.');
      return;
    }
    if (
      !Number.isInteger(yearsLeft) ||
      !Number.isInteger(extraMonths) ||
      extraMonths > 11 ||
      yearsLeft * 12 + extraMonths < 1 ||
      yearsLeft * 12 + extraMonths > 600
    ) {
      setError(
        'Ingresa un plazo de 1 a 600 meses. Los meses adicionales deben estar entre 0 y 11.',
      );
      return;
    }
    if (
      !Number.isFinite(principal) ||
      principal <= 0 ||
      !Number.isFinite(prepayment) ||
      prepayment > principal
    ) {
      setError('Ingresa un saldo mayor que cero y un abono entre cero y el saldo.');
      return;
    }
    if (
      ![feeAmount, other, monthlyInsurance, annualRate].every(Number.isFinite) ||
      annualRate > 100
    ) {
      setError('Usa montos sin signo y una tasa entre 0% y 100%.');
      return;
    }
    const data = simulatePrepayment({
      balance: principal,
      rate: annualRate,
      months: yearsLeft * 12 + extraMonths,
      abono: prepayment,
      fee: feeAmount,
      costs: other,
    });
    if (!data) {
      setError('No se pudo calcular con estos valores. Revisa el saldo, la tasa y el plazo.');
      return;
    }
    const key = JSON.stringify([
      data.abono,
      principal,
      annualRate,
      yearsLeft,
      extraMonths,
      feeAmount,
      other,
      monthlyInsurance,
      reference.toISOString(),
      currency,
      abonoUfQuote,
    ]);
    if (lastSubmitted.current === key && result) return;
    setError('');
    setSelected(data.scenarios[1].id);
    setShowRows(false);
    setRowLimit(24);
    setResult({ data, date: reference, insurance: monthlyInsurance, currency, abonoUfQuote });
    if (lastSubmitted.current !== key) {
      lastSubmitted.current = key;
      void analytics.track({ name: 'calculator_completed', type: 'prepayment' });
    }
  }

  async function loadUf() {
    setUfState('loading');
    if (ufState === 'unavailable') clearUfCache();
    const value = await getCurrentUf();
    if (value.source === 'mindicador' && value.sourceDate) {
      setUf(value);
      setUfState('idle');
    } else {
      setUfState('unavailable');
    }
  }

  function chooseScenario(id: PrepaymentScenarioId) {
    if (id === selected) return;
    setSelected(id);
    setShowRows(false);
    setRowLimit(24);
    void analytics.track({ name: 'scenario_compared', type: 'prepayment', scenario: id });
  }

  const format = result?.currency === 'CLP' ? formatCLP : formatUF;
  const selectedScenario = result?.data.scenarios.find((scenario) => scenario.id === selected);
  const checkpoints = result
    ? Array.from(
        new Set([
          0,
          ...[0.25, 0.5, 0.75, 1].map((fraction) =>
            Math.ceil(result.data.scenarios[0].rows.length * fraction),
          ),
        ]),
      )
    : [];

  return (
    <>
      <PageSeo
        page={seoPages.prepayment}
        breadcrumbs={breadcrumbsToSeo(breadcrumbs, routes.prepayment)}
        faqs={faqs}
      />
      <ToolPageLayout>
        <Breadcrumbs items={breadcrumbs} />
        <Heading level={1} style={styles.title}>
          Simulador de prepago hipotecario
        </Heading>
        <Text style={styles.copy}>
          Compara cuánto interés puedes ahorrar al abonar a capital en un crédito hipotecario de
          tasa fija en Chile.
        </Text>
        <Card style={styles.stack}>
          <Heading level={2} style={styles.sectionTitle}>
            Datos del crédito
          </Heading>
          <Text style={styles.copy}>
            Partimos con un ejemplo en UF. Reemplaza los datos por los de tu crédito.
          </Text>
          <ResponsiveColumns>
            <Button
              label={currency === 'UF' ? 'UF · seleccionada' : 'Usar UF'}
              onPress={() => changeCurrency('UF')}
              variant={currency === 'UF' ? 'primary' : 'outline'}
            />
            <Button
              label={currency === 'CLP' ? 'CLP · seleccionada' : 'Usar CLP'}
              onPress={() => changeCurrency('CLP')}
              variant={currency === 'CLP' ? 'primary' : 'outline'}
            />
          </ResponsiveColumns>
          <Text style={styles.copy}>
            Moneda de los montos: {currency}. Al cambiarla, vuelve a ingresar los montos. Escribe
            sin separador de miles.
          </Text>
          {currency === 'UF' ? (
            <Button
              label={abonoInPesos ? 'Ingresar el abono en UF' : 'Ingresar el abono en pesos'}
              variant="outline"
              onPress={() => {
                setAbonoInPesos(!abonoInPesos);
                edit('abono', '');
              }}
            />
          ) : null}
          {abonoInPesos ? (
            <FormField
              label="Valor de la UF para convertir el abono"
              helpText="Usa la UF en pesos de la fecha del abono. Escribe sin puntos de miles, por ejemplo 40600 o 40600,25."
            >
              <TextInput
                accessibilityLabel="Valor de la UF para convertir el abono"
                style={numericInputStyles.input}
                keyboardType="decimal-pad"
                value={fieldsValue.abonoUfQuote}
                onChangeText={(value) => edit('abonoUfQuote', value)}
              />
            </FormField>
          ) : null}
          <ResponsiveColumns>
            {fields.map(([key, fieldLabel, help]) => {
              const label =
                key === 'abono'
                  ? 'Abono a capital (' + (abonoInPesos ? 'CLP' : currency) + ')'
                  : fieldLabel;
              return (
                <FormField key={key} label={label} helpText={help}>
                  <TextInput
                    accessibilityLabel={label}
                    style={numericInputStyles.input}
                    keyboardType="decimal-pad"
                    value={fieldsValue[key]}
                    onChangeText={(value) => edit(key, value)}
                  />
                </FormField>
              );
            })}
          </ResponsiveColumns>
          <FormField
            label="Fecha del saldo y del abono"
            helpText="Usa el día de pago de una cuota. Si dejas el campo vacío, se usa la fecha de hoy en Chile."
          >
            <TextInput
              accessibilityLabel="Fecha del saldo y del abono"
              style={numericInputStyles.input}
              placeholder="AAAA-MM-DD"
              value={fieldsValue.date}
              onChangeText={(value) => edit('date', value)}
            />
          </FormField>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Button label="Comparar escenarios" onPress={submit} />
        </Card>
        {result && selectedScenario ? (
          <View style={styles.stack}>
            <Heading level={2} style={styles.sectionTitle}>
              Comparación de escenarios
            </Heading>
            <Text accessibilityLiveRegion="polite" style={styles.copy}>
              {result.data.abono === 0
                ? 'Sin abono, los escenarios conservan las condiciones originales.'
                : 'Ahorro neto = intereses evitados menos comisión y otros gastos.'}
            </Text>
            <Card style={styles.stack}>
              <Text>Saldo antes del prepago: {format(result.data.balanceBefore)}</Text>
              <Text>Desembolso inicial: {format(result.data.upfront)}</Text>
              <Text>
                Abono a capital: {format(result.data.abono)} · Comisión: {format(result.data.fee)} ·
                Otros costos: {format(result.data.costs)}
              </Text>
              <Text>
                Seguros mensuales informados: {format(result.insurance)}. Se excluyen de cuotas
                financieras y ahorros.
              </Text>
            </Card>
            <ResponsiveColumns>
              {result.data.scenarios.map((scenario) => (
                <Card key={scenario.id} style={styles.stack}>
                  <Heading level={3} style={styles.cardTitle}>
                    {labels[scenario.id]}
                  </Heading>
                  {scenario.id !== 'base' ? (
                    <Text style={styles.metric}>Ahorro neto: {format(scenario.netSavings)}</Text>
                  ) : null}
                  <Text>Saldo al inicio: {format(scenario.balance)}</Text>
                  <Text>Dividendo financiero: {format(scenario.monthlyPayment)}</Text>
                  <Text>Ahorro mensual inicial: {format(scenario.monthlySavings)}</Text>
                  <Text>
                    Plazo: {scenario.rows.length} meses · {scenario.monthsSaved} meses ahorrados
                  </Text>
                  <Text>Última cuota financiera: {format(scenario.rows.at(-1)?.payment ?? 0)}</Text>
                  <Text>Intereses pendientes: {format(scenario.totalInterest)}</Text>
                  <Text>Término estimado: {endDate(result.date, scenario.rows.length)}</Text>
                  <Button
                    label={
                      selected === scenario.id
                        ? 'Detalle seleccionado'
                        : 'Ver detalle de ' + labels[scenario.id].toLowerCase()
                    }
                    disabled={selected === scenario.id}
                    onPress={() => chooseScenario(scenario.id)}
                    variant="outline"
                  />
                </Card>
              ))}
            </ResponsiveColumns>
            {result.currency === 'CLP' ? (
              <Text style={styles.copy}>
                Montos calculados para un crédito pactado en pesos a tasa fija. Si tu crédito está
                en UF, elige UF como moneda del crédito.
              </Text>
            ) : null}
            {result.currency === 'UF' ? (
              <Card style={styles.stack}>
                <Heading level={3} style={styles.cardTitle}>
                  Equivalencia referencial en pesos
                </Heading>
                {result.abonoUfQuote !== undefined ? (
                  <>
                    <Text>
                      UF ingresada para la fecha del abono:{' '}
                      {'$' +
                        result.abonoUfQuote.toLocaleString('es-CL', {
                          maximumFractionDigits: 6,
                        })}{' '}
                      por UF.
                    </Text>
                    <Text>
                      Desembolso inicial:{' '}
                      {formatCLP(ufToClp(result.data.upfront, result.abonoUfQuote))} · Ahorro neto
                      del escenario elegido:{' '}
                      {formatCLP(ufToClp(selectedScenario.netSavings, result.abonoUfQuote))}
                    </Text>
                    <Text>
                      Equivalencia a UF fija para comparar. El equivalente en pesos de pagos futuros
                      cambia con la UF.
                    </Text>
                  </>
                ) : uf?.sourceDate ? (
                  <>
                    <Text>
                      UF de {uf.sourceDate.slice(0, 10)} según mindicador.cl: {formatCLP(uf.value)}{' '}
                      por UF.
                    </Text>
                    <Text>
                      Desembolso inicial: {formatCLP(ufToClp(result.data.upfront, uf.value))} ·
                      Ahorro neto del escenario elegido:{' '}
                      {formatCLP(ufToClp(selectedScenario.netSavings, uf.value))}
                    </Text>
                    <Text>
                      El equivalente en pesos de pagos futuros cambia con el valor de la UF.
                    </Text>
                  </>
                ) : (
                  <>
                    {ufState === 'unavailable' ? (
                      <Text accessibilityLiveRegion="polite">
                        UF fechada no disponible. Los resultados en UF siguen disponibles.
                      </Text>
                    ) : null}
                    <Button
                      label={
                        ufState === 'unavailable'
                          ? 'Reintentar consulta de UF'
                          : 'Consultar equivalencia en pesos'
                      }
                      disabled={ufState === 'loading'}
                      onPress={() => void loadUf()}
                      variant="outline"
                    />
                  </>
                )}
              </Card>
            ) : null}
            <Card style={styles.stack}>
              <Heading level={3} style={styles.cardTitle}>
                Evolución del saldo · {labels[selected]}
              </Heading>
              {checkpoints.map((month) => {
                const balance =
                  month === 0
                    ? selectedScenario.balance
                    : (selectedScenario.rows[month - 1]?.balance ?? 0);
                return (
                  <View key={month} style={styles.stack}>
                    <Text>
                      Mes {month}: {format(balance)}
                    </Text>
                    <View
                      style={styles.track}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      <View
                        style={[
                          styles.bar,
                          { width: `${(100 * balance) / result.data.balanceBefore}%` },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
              {selectedScenario.rows.length ? (
                <Button
                  label={showRows ? 'Ocultar amortización' : 'Mostrar amortización'}
                  variant="outline"
                  onPress={() => {
                    if (!showRows)
                      void analytics.track({
                        name: 'amortization_viewed',
                        type: 'prepayment',
                        scenario: selected,
                      });
                    setShowRows(!showRows);
                  }}
                />
              ) : (
                <Text>El crédito queda sin cuotas pendientes.</Text>
              )}
              {showRows ? (
                <>
                  <Text style={styles.copy}>
                    Los importes de cada columna se redondean por separado. Por eso una fila puede
                    diferir de la suma visible.
                  </Text>
                  <View style={styles.row}>
                    {['Mes', 'Cuota', 'Capital', 'Interés', 'Saldo'].map((label) => (
                      <Text key={label} style={styles.cell}>
                        {label}
                      </Text>
                    ))}
                  </View>
                  {selectedScenario.rows.slice(0, rowLimit).map((row) => (
                    <View
                      key={row.month}
                      style={styles.row}
                      accessible
                      accessibilityLabel={`Mes ${row.month}. Cuota ${format(row.payment)}. Capital ${format(row.principal)}. Interés ${format(row.interest)}. Saldo ${format(row.balance)}`}
                    >
                      <Text style={styles.cell}>{row.month}</Text>
                      {[row.payment, row.principal, row.interest, row.balance].map(
                        (amount, index) => (
                          <Text key={index} style={styles.cell}>
                            {format(amount)}
                          </Text>
                        ),
                      )}
                    </View>
                  ))}
                  {rowLimit < selectedScenario.rows.length ? (
                    <Button
                      label="Mostrar más meses"
                      variant="outline"
                      onPress={() => setRowLimit(rowLimit + 24)}
                    />
                  ) : null}
                </>
              ) : null}
            </Card>
          </View>
        ) : null}
        <CalculatorExplainer
          title="Cómo funciona el prepago hipotecario"
          whatItCalculates="Simula un abono total o parcial y compara el plazo, el dividendo y los intereses pendientes."
          dataUsed="Saldo insoluto, tasa fija, plazo en meses, abono y costos informados. La cuota se calcula por sistema francés con la tasa nominal anual dividida por doce."
          howToRead="El ahorro neto resta de los intereses evitados la comisión y otros gastos del prepago. El abono es capital que pagas antes. Revisa por separado el cambio de cuota y la fecha de término."
          limitations="Estimación para pagos mensuales, con abono inmediatamente después de una cuota. Si la fecha real cae entre vencimientos, pide al acreedor los intereses devengados y las condiciones de tu escritura."
          sections={[
            {
              heading: 'Ejemplo de prepago en UF',
              body: 'En un saldo de 2.000 UF a 10 años y 4,8% anual, abonar 400 UF con 6 UF de comisión baja el dividendo de 21,02 a 16,81 UF. Mantener el dividendo original acorta el plazo en 29 meses, con 204,32 UF de ahorro neto estimado.',
            },
          ]}
          faqs={faqs}
          relatedLinks={[
            { label: 'Qué es la UF', href: routes.learnUf },
            { label: 'Cuándo conviene refinanciar', href: routes.learnRefinance },
          ]}
        />
        <AppLink
          href={routes.mortgage}
          onPress={() =>
            void analytics.track({
              name: 'related_calculator_opened',
              from: 'prepayment',
              to: 'mortgage',
            })
          }
          textStyle={styles.link}
        >
          Simular un crédito hipotecario
        </AppLink>
        <AppLink
          href={routes.refinance}
          onPress={() =>
            void analytics.track({
              name: 'related_calculator_opened',
              from: 'prepayment',
              to: 'refinance',
            })
          }
          textStyle={styles.link}
        >
          Comparar un refinanciamiento
        </AppLink>
      </ToolPageLayout>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.primary, fontSize: 26, fontWeight: '700', lineHeight: 32 },
  sectionTitle: { color: colors.primary, fontSize: 20, fontWeight: '700' },
  cardTitle: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  stack: { gap: spacing.sm },
  copy: { color: colors.mutedText, lineHeight: 21 },
  error: { color: colors.danger },
  metric: { color: colors.primary, fontWeight: '700', fontSize: 17 },
  link: { color: colors.secondary, fontWeight: '600', paddingVertical: 12 },
  track: { height: 7, backgroundColor: colors.border, borderRadius: 4 },
  bar: { height: 7, backgroundColor: colors.primary, borderRadius: 4 },
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: 6,
  },
  cell: { flex: 1, fontSize: 12, color: colors.text, paddingHorizontal: 2 },
});
