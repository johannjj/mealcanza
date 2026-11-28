import { useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FormField } from '@/components/forms/FormField';
import { numericInputStyles } from '@/components/forms/numericInputStyles';
import { ToolPageLayout } from '@/components/layout/ToolPageLayout';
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
import { formatCLP } from '@/utils/currency';
import { formatUF } from '@/utils/uf';
import {
  investmentHorizons,
  propertyExpenseLabels,
  type InvestmentHorizon,
  type InvestmentScenario,
} from '@/utils/propertyYield';
import { PropertyYieldResults, scenarioNames, type InvestmentQuote } from './PropertyYieldResults';
import {
  parseInvestment,
  purchaseExample,
  type Currency,
  type DownPayment,
  type Expense,
  type Fields,
  type InvestmentMode,
  type ScenarioOverrides,
} from './investmentForm';

const calculator = 'real_estate_investment';
const analytics = services.analyticsRepository;
const breadcrumbs = [
  { label: 'Inicio', href: routes.home },
  { label: 'Vivienda', href: routes.vivienda },
  { label: 'Rentabilidad inmobiliaria' },
];
const modes = {
  purchase: 'Compra financiada',
  existing: 'Propiedad existente',
  cash: 'Compra al contado',
} as const;
const downModes = {
  percent: 'Pie en %',
  amount: 'Pie en monto',
  financed: 'Monto financiado',
} as const;
const extraAssumptions = [
  ['rent', 'Arriendo mensual'],
  ['vacancy', 'Vacancia (%)'],
  ['maintenance', 'Mantención mensual'],
  ['appreciation', 'Variación anual del valor (%)'],
] as const;
const faqs = [
  {
    question: '¿Cómo calcular la rentabilidad de una propiedad en arriendo?',
    answer:
      'Divide el arriendo bruto anual por el valor de la propiedad. Para la rentabilidad operativa neta, usa el ingreso efectivo después de vacancia y resta los gastos del propietario.',
  },
  {
    question: '¿Por qué hay patrimonio si el flujo de caja es negativo?',
    answer:
      'El flujo descuenta la cuota completa y los seguros hipotecarios. La parte de capital de la cuota disminuye la deuda y puede aumentar el patrimonio aunque falte dinero para cubrir los pagos del mes.',
  },
  {
    question: '¿El simulador aplica beneficios DFL2?',
    answer:
      'La estimación es antes del impuesto a la renta. La aplicación del DFL2 depende de la vivienda y de la situación tributaria de la persona. Usa las contribuciones que correspondan a tu propiedad.',
  },
];

function initialExpenses(maintenance: string): Expense[] {
  return propertyExpenseLabels.map((_, index) => ({
    amount: index === 3 ? maintenance : '0',
    owner: true,
  }));
}
function NumericField({
  label,
  value,
  change,
  help,
  kind,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  help?: string;
  kind?: 'date' | 'signed';
}) {
  return (
    <FormField label={label} helpText={help}>
      <TextInput
        accessibilityLabel={label}
        style={numericInputStyles.input}
        keyboardType={kind ? 'default' : 'decimal-pad'}
        placeholder={kind === 'date' ? 'AAAA-MM-DD' : undefined}
        value={value}
        onChangeText={change}
      />
    </FormField>
  );
}

export function PropertyYieldScreen() {
  const scroll = useRef<ScrollView>(null);
  const [mode, setMode] = useState<InvestmentMode>('purchase');
  const [currency, setCurrency] = useState<Currency>('UF');
  const [cashInPesos, setCashInPesos] = useState(true);
  const [fields, setFields] = useState<Fields>(purchaseExample);
  const [downPayment, setDownPayment] = useState<DownPayment>('percent');
  const [vacancyInMonths, setVacancyInMonths] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [horizon, setHorizon] = useState<InvestmentHorizon>(10);
  const [expenses, setExpenses] = useState(() => initialExpenses('30000'));
  const [overrides, setOverrides] = useState<ScenarioOverrides>({});
  const [providerQuote, setProviderQuote] = useState<InvestmentQuote | null>(null);
  const [ufStatus, setUfStatus] = useState<'idle' | 'loading' | 'unavailable'>('idle');
  const [error, setError] = useState('');
  const [result, setResult] = useState<Extract<
    ReturnType<typeof parseInvestment>,
    { runs: unknown }
  > | null>(null);
  const started = useRef(false);
  const completed = useRef('');
  const cashCurrency = currency === 'UF' && cashInPesos ? 'CLP' : currency;
  const format = currency === 'UF' ? formatUF : formatCLP;

  function interact() {
    if (!started.current) {
      started.current = true;
      void analytics.track({ name: 'calculator_started', type: calculator });
    }
    setError('');
  }

  function update(key: keyof Fields, value: string) {
    interact();
    setFields((current) => ({ ...current, [key]: value }));
  }

  function field(key: keyof Fields, label: string, help?: string, kind?: 'date' | 'signed') {
    return (
      <NumericField
        label={label}
        value={fields[key]}
        change={(value) => update(key, value)}
        help={help}
        kind={kind}
      />
    );
  }

  function loadExample(example: InvestmentMode) {
    interact();
    setMode(example);
    setCurrency(example === 'cash' ? 'CLP' : 'UF');
    setCashInPesos(example !== 'cash');
    setDownPayment('percent');
    setVacancyInMonths(false);
    setHorizon(10);
    setOverrides({});
    setProviderQuote(null);
    setUfStatus('idle');
    if (example === 'existing') {
      setFields({
        ...purchaseExample,
        price: '2960',
        value: '3200',
        purchaseCosts: '0',
        balance: '2700',
        rate: '',
        years: '',
        months: '',
        payment: '510000',
        rent: '450000',
      });
      setExpenses(initialExpenses('25000'));
    } else if (example === 'cash') {
      setFields({ ...purchaseExample, price: '100000000', purchaseCosts: '0', quote: '' });
      setExpenses(initialExpenses('50000'));
    } else {
      setFields(purchaseExample);
      setExpenses(initialExpenses('30000'));
    }
  }

  function changeCurrency(next: Currency) {
    if (currency === next) return;
    interact();
    setCurrency(next);
    setCashInPesos(false);
    setFields((current) => ({
      ...current,
      price: '',
      value: '',
      down: downPayment === 'percent' ? current.down : '',
      balance: '',
      pastCapital: '',
      rent: '',
      payment: '',
      mortgageInsurance: '',
      otherIncome: '',
      purchaseCosts: '',
      setupCosts: '',
    }));
    setExpenses(initialExpenses('0'));
    setOverrides({});
  }

  function toggleMixed() {
    interact();
    setCashInPesos(!cashInPesos);
    setFields((current) => ({
      ...current,
      rent: '',
      payment: '',
      mortgageInsurance: '',
      otherIncome: '',
      purchaseCosts: '',
      setupCosts: '',
    }));
    setExpenses(initialExpenses('0'));
    setOverrides({});
  }

  async function loadUf() {
    interact();
    if (ufStatus === 'loading') return;
    if (ufStatus === 'unavailable') clearUfCache();
    setUfStatus('loading');
    const uf = await getCurrentUf();
    if (uf.source === 'mindicador' && uf.sourceDate) {
      const quote = { value: uf.value, date: uf.sourceDate.slice(0, 10), source: 'mindicador.cl' };
      setProviderQuote(quote);
      setFields((current) => ({ ...current, quote: String(quote.value), quoteDate: quote.date }));
      setUfStatus('idle');
    } else setUfStatus('unavailable');
  }

  function submit() {
    interact();
    const parsed = parseInvestment({
      fields,
      mode,
      currency,
      cashInPesos,
      downPayment,
      vacancyInMonths,
      horizon,
      expenses,
      overrides,
      providerQuote,
    });
    if (parsed.error !== undefined) {
      setError(parsed.error);
      return;
    }
    setResult(parsed);
    Keyboard.dismiss();
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
    if (completed.current !== parsed.key) {
      completed.current = parsed.key;
      void analytics.track({ name: 'calculator_completed', type: calculator });
    }
  }

  return (
    <>
      <PageSeo
        page={seoPages.propertyYield}
        breadcrumbs={breadcrumbsToSeo(breadcrumbs, routes.propertyYield)}
        faqs={faqs}
      />
      <ToolPageLayout scrollRef={scroll}>
        <Breadcrumbs items={breadcrumbs} />
        <Heading level={1} style={styles.title}>
          Calculadora de rentabilidad inmobiliaria
        </Heading>
        <Text style={styles.copy}>
          Evalúa una compra para arrendar o una propiedad existente. Compara el rendimiento del
          arriendo, el flujo de caja y el patrimonio.
        </Text>
        {result ? (
          <>
            <Button
              label="Editar simulación"
              variant="outline"
              onPress={() => {
                setResult(null);
                requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
              }}
            />
            <PropertyYieldResults
              runs={result.runs}
              format={format}
              quote={result.quote}
              existing={mode === 'existing'}
              usesMarketValue={mode === 'existing' && fields.value.trim() !== ''}
              onEvent={(name, scenario) =>
                void analytics.track({ name, type: calculator, scenario })
              }
            />
          </>
        ) : (
          <View style={styles.stack}>
            <Card style={styles.stack}>
              <Heading level={2} style={styles.heading}>
                Tipo de inversión
              </Heading>
              <Text style={styles.copy}>
                Partimos con un ejemplo hipotecario. Puedes editar los datos o cargar otro ejemplo
                hipotético.
              </Text>
              <ResponsiveColumns>
                {(Object.keys(modes) as InvestmentMode[]).map((id) => (
                  <Button
                    key={id}
                    label={modes[id]}
                    variant={mode === id ? 'primary' : 'outline'}
                    onPress={() => {
                      if (mode !== id) {
                        interact();
                        setFields((current) => ({
                          ...current,
                          balance: '',
                          payment: '',
                          rate: id === 'existing' ? '' : current.rate,
                          years: id === 'existing' ? '' : current.years,
                          months: id === 'existing' ? '' : current.months,
                        }));
                        setMode(id);
                      }
                    }}
                  />
                ))}
              </ResponsiveColumns>
              <ResponsiveColumns>
                <Button
                  label="Ejemplo con crédito"
                  variant="outline"
                  onPress={() => loadExample('purchase')}
                />
                <Button
                  label="Ejemplo de propiedad existente"
                  variant="outline"
                  onPress={() => loadExample('existing')}
                />
                <Button
                  label="Ejemplo al contado"
                  variant="outline"
                  onPress={() => loadExample('cash')}
                />
              </ResponsiveColumns>
            </Card>
            <Card style={styles.stack}>
              <Heading level={2} style={styles.heading}>
                Propiedad e ingresos
              </Heading>
              <ResponsiveColumns>
                <Button
                  label={currency === 'UF' ? 'UF · seleccionada' : 'Usar UF'}
                  variant={currency === 'UF' ? 'primary' : 'outline'}
                  onPress={() => changeCurrency('UF')}
                />
                <Button
                  label={currency === 'CLP' ? 'CLP · seleccionado' : 'Usar CLP'}
                  variant={currency === 'CLP' ? 'primary' : 'outline'}
                  onPress={() => changeCurrency('CLP')}
                />
              </ResponsiveColumns>
              {currency === 'UF' ? (
                <>
                  <Button
                    label={
                      cashInPesos
                        ? 'Ingresar arriendo y gastos en UF'
                        : 'Ingresar arriendo y gastos en pesos'
                    }
                    variant="outline"
                    onPress={toggleMixed}
                  />
                  <ResponsiveColumns>
                    {field(
                      'quote',
                      'Valor de la UF en pesos',
                      cashInPesos
                        ? 'Necesario para convertir los montos ingresados en pesos. Sin puntos de miles.'
                        : 'Opcional para una proyección separada en pesos. Sin puntos de miles.',
                    )}
                    {field(
                      'quoteDate',
                      'Fecha de la UF',
                      'Opcional para un valor hipotético.',
                      'date',
                    )}
                  </ResponsiveColumns>
                  <Button
                    label={
                      ufStatus === 'unavailable'
                        ? 'Reintentar consulta de UF'
                        : 'Consultar UF de referencia'
                    }
                    disabled={ufStatus === 'loading'}
                    variant="outline"
                    onPress={() => void loadUf()}
                  />
                  {ufStatus === 'unavailable' ? (
                    <Text accessibilityLiveRegion="polite" style={styles.copy}>
                      UF fechada no disponible. Puedes seguir con un valor ingresado o con todos los
                      montos en UF.
                    </Text>
                  ) : null}
                </>
              ) : null}
              <ResponsiveColumns>
                {field('price', 'Precio de compra (' + currency + ')')}
                {mode === 'existing'
                  ? field(
                      'value',
                      'Valor comercial actual (' + currency + ')',
                      'Si lo omites, se usa el precio de compra como referencia.',
                    )
                  : null}
                {field('rent', 'Arriendo mensual (' + cashCurrency + ')')}
                {field('vacancy', vacancyInMonths ? 'Vacancia (meses por año)' : 'Vacancia (%)')}
              </ResponsiveColumns>
              <Button
                label={
                  vacancyInMonths ? 'Indicar vacancia en porcentaje' : 'Indicar vacancia en meses'
                }
                variant="outline"
                onPress={() => {
                  interact();
                  setVacancyInMonths(!vacancyInMonths);
                  setFields((previous) => ({ ...previous, vacancy: '' }));
                }}
              />
            </Card>
            {mode !== 'cash' ? (
              <Card style={styles.stack}>
                <Heading level={2} style={styles.heading}>
                  Financiamiento
                </Heading>
                {mode === 'purchase' ? (
                  <>
                    <ResponsiveColumns>
                      {(Object.keys(downModes) as DownPayment[]).map((id) => (
                        <Button
                          key={id}
                          label={downModes[id]}
                          variant={downPayment === id ? 'primary' : 'outline'}
                          onPress={() => {
                            if (id !== downPayment) {
                              setDownPayment(id);
                              update('down', '');
                            }
                          }}
                        />
                      ))}
                    </ResponsiveColumns>
                    {field(
                      'down',
                      downModes[downPayment] +
                        (downPayment !== 'percent' ? ' (' + currency + ')' : ''),
                    )}
                  </>
                ) : (
                  field(
                    'balance',
                    'Saldo hipotecario (' + currency + ')',
                    'Ingresa cero si el crédito está pagado.',
                  )
                )}
                <ResponsiveColumns>
                  {field('rate', 'Tasa anual nominal (%)')}
                  {field(
                    'years',
                    mode === 'existing' ? 'Años restantes de crédito' : 'Años de crédito',
                  )}
                  {field('months', 'Meses adicionales de crédito', 'De 0 a 11.')}
                  {field(
                    'payment',
                    'Dividendo financiero mensual (' + cashCurrency + ')',
                    mode === 'existing'
                      ? 'Puedes indicar la cuota sin tasa ni plazo. En ese caso no se estima amortización.'
                      : 'Opcional. Vacío para calcular con la tasa y el plazo.',
                  )}
                  {field(
                    'mortgageInsurance',
                    'Seguros hipotecarios mensuales (' + cashCurrency + ')',
                    'Ingresa solo los seguros separados del dividendo.',
                  )}
                </ResponsiveColumns>
              </Card>
            ) : null}
            <Button
              label={
                advanced ? 'Ocultar opciones avanzadas' : 'Ver gastos, escenarios y proyección'
              }
              variant="outline"
              onPress={() => setAdvanced(!advanced)}
            />
            {advanced ? (
              <>
                <Card style={styles.stack}>
                  <Heading level={2} style={styles.heading}>
                    Ingresos y gastos del propietario
                  </Heading>
                  <ResponsiveColumns>
                    {field(
                      'otherIncome',
                      'Otros ingresos mensuales (' + cashCurrency + ')',
                      'Incluye estacionamiento o bodega. Excluye la garantía de arriendo.',
                    )}
                    {field(
                      'purchaseCosts',
                      'Gastos operacionales iniciales (' + cashCurrency + ')',
                    )}
                    {field(
                      'setupCosts',
                      'Habilitación o remodelación inicial (' + cashCurrency + ')',
                    )}
                    {mode === 'existing'
                      ? field(
                          'pastCapital',
                          'Capital efectivamente aportado (' + currency + ')',
                          'Opcional. Incluye efectivo aportado y gastos iniciales pagados, según tus registros.',
                        )
                      : null}
                  </ResponsiveColumns>
                  <Text style={styles.copy}>
                    Usa un promedio mensual para costos anuales. Los gastos del arrendatario quedan
                    fuera. Si un seguro se ingresó en financiamiento, déjalo fuera de los gastos
                    operativos.
                  </Text>
                  <ResponsiveColumns>
                    {expenses.map(({ amount, owner, includedInMortgage }, index) => (
                      <View key={propertyExpenseLabels[index]} style={styles.stack}>
                        <NumericField
                          label={propertyExpenseLabels[index] + ' (' + cashCurrency + ' al mes)'}
                          value={amount}
                          change={(value) => {
                            interact();
                            setExpenses((current) =>
                              current.map((item, i) =>
                                i === index ? { ...item, amount: value } : item,
                              ),
                            );
                          }}
                        />
                        <Button
                          label={owner ? 'Paga propietario' : 'Paga arrendatario'}
                          accessibilityLabel={
                            propertyExpenseLabels[index] +
                            ': ' +
                            (owner ? 'paga propietario' : 'paga arrendatario') +
                            '. Cambiar responsable'
                          }
                          variant="outline"
                          onPress={() => {
                            interact();
                            setExpenses((current) =>
                              current.map((item, i) =>
                                i === index ? { ...item, owner: !owner } : item,
                              ),
                            );
                          }}
                        />
                        {index === 2 && mode !== 'cash' ? (
                          <Button
                            label={
                              includedInMortgage
                                ? 'Seguro ya incluido en financiamiento'
                                : 'Marcar seguro como incluido en financiamiento'
                            }
                            variant="outline"
                            onPress={() => {
                              interact();
                              setExpenses((current) =>
                                current.map((item, i) =>
                                  i === index
                                    ? { ...item, includedInMortgage: !includedInMortgage }
                                    : item,
                                ),
                              );
                            }}
                          />
                        ) : null}
                      </View>
                    ))}
                  </ResponsiveColumns>
                </Card>
                <Card style={styles.stack}>
                  <Heading level={2} style={styles.heading}>
                    Supuestos de proyección
                  </Heading>
                  <ResponsiveColumns>
                    {investmentHorizons.map((years) => (
                      <Button
                        key={years}
                        label={years + ' años'}
                        variant={horizon === years ? 'primary' : 'outline'}
                        onPress={() => {
                          interact();
                          setHorizon(years);
                        }}
                      />
                    ))}
                  </ResponsiveColumns>
                  <Text style={styles.copy}>
                    Las tasas se aplican en la moneda de la inversión. Una tasa negativa representa
                    una disminución.
                  </Text>
                  <ResponsiveColumns>
                    {field(
                      'appreciation',
                      'Variación anual del valor · Base (%)',
                      undefined,
                      'signed',
                    )}
                    {field('rentGrowth', 'Variación anual del arriendo (%)', undefined, 'signed')}
                    {field(
                      'expenseGrowth',
                      'Variación anual de los gastos (%)',
                      undefined,
                      'signed',
                    )}
                    {currency === 'UF'
                      ? field(
                          'ufGrowth',
                          'Variación anual de la UF en CLP (%)',
                          undefined,
                          'signed',
                        )
                      : null}
                  </ResponsiveColumns>
                </Card>
                <Card style={styles.stack}>
                  <Heading level={2} style={styles.heading}>
                    Supuestos de escenarios
                  </Heading>
                  <Text style={styles.copy}>
                    El escenario base usa el formulario. Conservador aplica −5% al arriendo, +5
                    puntos a vacancia, +20% a mantención y −2 puntos al valor anual. Optimista
                    aplica +5%, −3 puntos, −20% y +2 puntos respectivamente. Escribe un valor para
                    sustituir el supuesto.
                  </Text>
                  <ResponsiveColumns>
                    {(['conservative', 'optimistic'] as const).map((id) => (
                      <View key={id} style={styles.stack}>
                        <Heading level={3} style={styles.heading}>
                          {scenarioNames[id]}
                        </Heading>
                        {extraAssumptions.map(([key, label]) => (
                          <NumericField
                            key={key}
                            label={label + ' · ' + scenarioNames[id]}
                            value={overrides[id]?.[key] ?? ''}
                            kind={key === 'appreciation' ? 'signed' : undefined}
                            help={
                              key === 'rent' || key === 'maintenance'
                                ? 'Monto en ' + cashCurrency + '.'
                                : undefined
                            }
                            change={(value) => {
                              interact();
                              setOverrides((current) => ({
                                ...current,
                                [id]: { ...current[id], [key as keyof InvestmentScenario]: value },
                              }));
                            }}
                          />
                        ))}
                      </View>
                    ))}
                  </ResponsiveColumns>
                </Card>
              </>
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <Button label="Calcular rentabilidad" onPress={submit} />
          </View>
        )}
        <CalculatorExplainer
          title="Cómo calcular la rentabilidad de una propiedad en arriendo"
          whatItCalculates="La rentabilidad bruta anual divide el arriendo bruto por el valor de la propiedad. La neta divide el ingreso operativo neto por ese mismo valor."
          dataUsed="El ingreso efectivo descuenta la vacancia del arriendo y de los otros ingresos asociados. Del ingreso efectivo se restan gastos del propietario para calcular el ingreso operativo neto. Después se restan las cuotas y seguros hipotecarios para calcular flujo de caja."
          howToRead="El retorno sobre capital divide el flujo anual por el efectivo aportado. El patrimonio resta la deuda al valor actual de la propiedad. La recuperación simple usa el flujo del primer año; solo se muestra si es positivo y se conoce el aporte."
          limitations="Escenarios antes de impuesto a la renta, con supuestos editables y sin venta proyectada. La garantía de arriendo queda fuera de los ingresos. Revisa contribuciones, costos de compra y tributación de cada inmueble."
          sections={[
            {
              heading: 'Ejemplo de una compra al contado',
              body: 'Para una propiedad de $100.000.000, un arriendo mensual de $500.000, 5% de vacancia y $50.000 mensuales de gastos, el ingreso operativo neto es $5.100.000 al año. La rentabilidad operativa neta estimada es 5,1%.',
            },
          ]}
          faqs={faqs}
          relatedLinks={[{ label: 'Qué es la UF en Chile', href: routes.learnUf }]}
        />
        {(
          [
            { id: 'mortgage', label: 'Simular crédito hipotecario' },
            { id: 'prepayment', label: 'Simular prepago hipotecario' },
            { id: 'refinance', label: 'Comparar refinanciamiento hipotecario' },
          ] as const
        ).map(({ id, label }) => (
          <AppLink
            key={id}
            href={routes[id]}
            textStyle={styles.link}
            onPress={() =>
              void analytics.track({
                name: 'related_calculator_opened',
                from: calculator,
                to: id,
              })
            }
          >
            {label}
          </AppLink>
        ))}
      </ToolPageLayout>
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  title: { color: colors.primary, fontWeight: '700', fontSize: 26, lineHeight: 32 },
  heading: { color: colors.primary, fontWeight: '700', fontSize: 17 },
  copy: { color: colors.mutedText, lineHeight: 21 },
  link: { color: colors.secondary, fontWeight: '600', paddingVertical: 12 },
  error: { color: colors.danger },
});
