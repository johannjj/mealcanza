import { useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
import {
  refinanceExplainer,
  refinanceFaqs,
  refinanceRelatedLinks,
} from '@/constants/calculatorSeoContent';
import { seoPages, absoluteUrl } from '@/constants/seo';
import { routes } from '@/navigation/routes';
import { services } from '@/services/container';
import { addSimulationHistoryEntry } from '@/services/simulationHistoryService';
import { shareTextResult } from '@/services/shareResultService';
import { clearUfCache, getCurrentUf } from '@/services/ufService';
import { colors, spacing } from '@/theme';
import { formatCLP } from '@/utils/currency';
import { formatUF } from '@/utils/uf';
import {
  compareRefinancing,
  refinanceExpenseLabels,
  type RefinanceComparison,
} from '@/utils/refinanceComparison';
import { RefinanceComparisonResults } from './RefinanceComparisonResults';

type Currency = 'UF' | 'CLP';
type Offer = {
  id: number;
  rate: string;
  years: string;
  months: string;
  insurance: string;
  extra: string;
  expenses: { amount: string; financed: boolean }[];
};

const analytics = services.analyticsRepository;
const breadcrumbs = [
  { label: 'Inicio', href: routes.home },
  { label: 'Vivienda', href: routes.vivienda },
  { label: 'Refinanciar' },
];
const initialCredit = {
  balance: '2700',
  rate: '5,07',
  years: '26',
  months: '8',
  insurance: '0',
  payment: '',
  date: '',
};

function newOffer(id: number): Offer {
  return {
    id,
    rate: '3,99',
    years: '26',
    months: '8',
    insurance: '0',
    extra: '0',
    expenses: refinanceExpenseLabels.map(() => ({ amount: '0', financed: false })),
  };
}

function number(raw: string, optional = false) {
  const value = raw.trim();
  if (!value && optional) return 0;
  return /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

function money(raw: string, currency: Currency, optional = false) {
  if (currency === 'UF') return number(raw, optional);
  const value = raw.trim();
  if (!value && optional) return 0;
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value)) return NaN;
  const amount = Number(value.replace(/\./g, ''));
  return Number.isSafeInteger(amount) ? amount : NaN;
}

function term(years: string, months: string) {
  const year = number(years, true);
  const month = number(months, true);
  return Number.isInteger(year) && Number.isInteger(month) && month <= 11 ? year * 12 + month : NaN;
}

function Field({
  label,
  value,
  edit,
  help,
  date,
}: {
  label: string;
  value: string;
  edit: (value: string) => void;
  help?: string;
  date?: boolean;
}) {
  return (
    <FormField label={label} helpText={help}>
      <TextInput
        accessibilityLabel={label}
        style={numericInputStyles.input}
        keyboardType={date ? 'default' : 'decimal-pad'}
        placeholder={date ? 'AAAA-MM-DD' : undefined}
        value={value}
        onChangeText={edit}
      />
    </FormField>
  );
}

export function RefinanceSimulatorScreen() {
  const scroll = useRef<ScrollView>(null);
  const [currency, setCurrency] = useState<Currency>('UF');
  const [credit, setCredit] = useState(initialCredit);
  const [offers, setOffers] = useState(() => [newOffer(1)]);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [expensesInPesos, setExpensesInPesos] = useState(false);
  const [quote, setQuote] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    comparison: RefinanceComparison;
    date: string;
    quote?: number;
    key: string;
  } | null>(null);
  const [uf, setUf] = useState<{ value: number; date: string } | null>(null);
  const [ufState, setUfState] = useState<'idle' | 'loading' | 'unavailable'>('idle');
  const started = useRef(false);
  const completed = useRef('');
  const format = currency === 'UF' ? formatUF : formatCLP;

  function edit() {
    if (!started.current) {
      started.current = true;
      void analytics.track({ name: 'calculator_started', type: 'refinance' });
    }
    setResult(null);
    setError('');
  }

  function updateCredit(key: keyof typeof initialCredit, value: string) {
    edit();
    setCredit((previous) => ({ ...previous, [key]: value }));
  }

  function updateOffer(id: number, patch: Partial<Offer>) {
    edit();
    setOffers((previous) =>
      previous.map((offer) => (offer.id === id ? { ...offer, ...patch } : offer)),
    );
  }

  function changeCurrency(value: Currency) {
    if (currency === value) return;
    edit();
    setCurrency(value);
    setExpensesInPesos(false);
    setCredit((previous) => ({ ...previous, balance: '', insurance: '', payment: '' }));
    setOffers((previous) =>
      previous.map((offer) => ({
        ...offer,
        insurance: '',
        extra: '',
        expenses: newOffer(offer.id).expenses,
      })),
    );
  }

  function addOffer() {
    const id = [1, 2, 3].find((candidate) => offers.every((offer) => offer.id !== candidate));
    if (!id) return;
    edit();
    setOffers((previous) => [...previous, newOffer(id)].sort((a, b) => a.id - b.id));
  }

  async function requestUf() {
    if (ufState === 'unavailable') clearUfCache();
    setUfState('loading');
    const value = await getCurrentUf();
    if (value.source === 'mindicador' && value.sourceDate) {
      setUf({ value: value.value, date: value.sourceDate.slice(0, 10) });
      setUfState('idle');
    } else setUfState('unavailable');
  }

  function simulate() {
    const previousResult = result;
    edit();
    const date =
      credit.date.trim() ||
      new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Santiago' });
    const dateValue = new Date(date + 'T12:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(dateValue.getTime()) ||
      dateValue.toISOString().slice(0, 10) !== date ||
      dateValue.getUTCFullYear() < 1900 ||
      dateValue.getUTCFullYear() > 2100
    ) {
      setError('Ingresa una fecha válida entre 1900 y 2100 (AAAA-MM-DD).');
      return;
    }
    const quoteValue = currency === 'UF' && quote.trim() ? number(quote) : undefined;
    if (
      (expensesInPesos && quoteValue === undefined) ||
      (quoteValue !== undefined && (!Number.isFinite(quoteValue) || quoteValue <= 0))
    ) {
      setError('Ingresa un valor de UF positivo, sin puntos de miles; por ejemplo 40600.');
      return;
    }
    const balance = money(credit.balance, currency);
    const current = {
      rate: number(credit.rate),
      months: term(credit.years, credit.months),
      insurance: money(credit.insurance, currency, true),
      payment: credit.payment.trim() ? money(credit.payment, currency) : undefined,
    };
    const offerTerms = offers.map((offer) => ({
      id: offer.id,
      rate: number(offer.rate),
      months: term(offer.years, offer.months),
      insurance: money(offer.insurance, currency, true),
      extra: money(offer.extra, currency, true),
      expenses: offer.expenses.map(({ amount, financed }) => ({
        amount:
          expensesInPesos && quoteValue
            ? money(amount, 'CLP', true) / quoteValue
            : money(amount, currency, true),
        financed,
      })),
    }));
    const comparison = compareRefinancing({ balance, current, offers: offerTerms });
    if (!comparison) {
      setError(
        'Revisa montos sin signo, tasas de 0% a 100%, plazos de 1 a 600 meses y meses adicionales de 0 a 11. Si ingresaste el dividendo actual, debe ser coherente con el saldo, la tasa y el plazo.',
      );
      return;
    }
    const key = JSON.stringify([balance, current, offerTerms, currency, date, quoteValue]);
    if (previousResult?.key === key) {
      setResult(previousResult);
      return;
    }
    setResult({ comparison, date, quote: quoteValue, key });
    Keyboard.dismiss();
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
    if (completed.current === key) return;
    completed.current = key;
    void analytics.track({ name: 'calculator_completed', type: 'refinance' });
    const first = comparison.offers[0];
    if (first)
      void addSimulationHistoryEntry({
        type: 'refinance',
        primaryResultLabel: 'Ahorro neto · Oferta ' + first.id,
        primaryResultValue: format(first.netSavings),
        route: routes.refinance,
        formulaVersion: 'refinance-v2',
        params: {
          currentBalance: balance,
          currentMonthlyPayment: comparison.base.payment,
          remainingTermYears: current.months / 12,
          currency,
          currentRate: current.rate,
        },
      });
  }

  async function share() {
    const offer = result?.comparison.offers[0];
    if (!offer) return;
    const shared = await shareTextResult(
      'Simulé el refinanciamiento de mi crédito hipotecario en Me Alcanza. Compara cuota, plazo, gastos y costo total en ' +
        absoluteUrl(routes.refinance),
    );
    if (shared)
      void analytics.track({
        name: 'result_shared',
        type: 'refinance',
        shareMethod: Platform.OS === 'web' ? 'web' : 'native',
      });
  }

  const equivalence =
    result?.quote !== undefined && result
      ? { value: result.quote, date: result.date, manual: true }
      : uf
        ? { ...uf, manual: false }
        : null;

  return (
    <>
      <PageSeo
        page={seoPages.refinance}
        breadcrumbs={breadcrumbsToSeo(breadcrumbs, routes.refinance)}
        faqs={refinanceFaqs}
      />
      <ToolPageLayout scrollRef={scroll}>
        <Breadcrumbs items={breadcrumbs} />
        <Heading level={1} style={styles.title}>
          Refinanciar un crédito hipotecario
        </Heading>
        <Text style={styles.copy}>
          Compara tu crédito con hasta tres ofertas en la misma moneda. Los datos iniciales son un
          ejemplo hipotético.
        </Text>
        {result ? (
          <>
            <Button
              label="Editar datos"
              variant="outline"
              onPress={() => {
                setResult(null);
                requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
              }}
            />
            <RefinanceComparisonResults
              key={result.key}
              comparison={result.comparison}
              date={result.date}
              format={format}
              onEvent={(name, scenario) =>
                void analytics.track({ name, type: 'refinance', scenario })
              }
            />
            {currency === 'UF' ? (
              <Card style={styles.stack}>
                <Heading level={3} style={styles.subtitle}>
                  Equivalencia referencial en pesos
                </Heading>
                {equivalence ? (
                  <>
                    <Text>
                      UF de referencia:{' '}
                      {equivalence.value.toLocaleString('es-CL', { maximumFractionDigits: 6 })}{' '}
                      pesos por UF · {equivalence.date} (
                      {equivalence.manual
                        ? 'valor ingresado para la fecha indicada'
                        : 'mindicador.cl'}
                      ).
                    </Text>
                    <Text>
                      Crédito actual · costo total:{' '}
                      {formatCLP(result.comparison.base.totalPaid * equivalence.value)}.
                    </Text>
                    {result.comparison.offers.map(({ id, cost, netSavings }) => (
                      <Text key={id}>
                        Oferta {id} · costo comparable: {formatCLP(cost * equivalence.value)} ·
                        ahorro neto: {formatCLP(netSavings * equivalence.value)}.
                      </Text>
                    ))}
                    <Text>Los pagos futuros en pesos variarán con la UF.</Text>
                  </>
                ) : (
                  <>
                    {ufState === 'unavailable' ? (
                      <Text accessibilityLiveRegion="polite">
                        UF fechada no disponible. La comparación en UF sigue disponible.
                      </Text>
                    ) : null}
                    <Button
                      label={
                        ufState === 'unavailable'
                          ? 'Reintentar consulta de UF'
                          : 'Consultar equivalencia en pesos'
                      }
                      variant="outline"
                      onPress={() => void requestUf()}
                      disabled={ufState === 'loading'}
                    />
                  </>
                )}
              </Card>
            ) : null}
            <Button label="Compartir simulador" variant="outline" onPress={() => void share()} />
          </>
        ) : (
          <View style={styles.stack}>
            <Card style={styles.stack}>
              <Heading level={2} style={styles.subtitle}>
                Crédito actual
              </Heading>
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
                Saldo, dividendos y seguros en {currency}. Para montos en UF usa coma decimal y
                escribe sin separador de miles.
              </Text>
              <ResponsiveColumns>
                <Field
                  label="Saldo insoluto"
                  value={credit.balance}
                  edit={(value) => updateCredit('balance', value)}
                />
                <Field
                  label="Tasa anual actual (%)"
                  value={credit.rate}
                  edit={(value) => updateCredit('rate', value)}
                />
                <Field
                  label="Años restantes"
                  value={credit.years}
                  edit={(value) => updateCredit('years', value)}
                />
                <Field
                  label="Meses restantes adicionales"
                  value={credit.months}
                  edit={(value) => updateCredit('months', value)}
                />
                <Field
                  label="Dividendo financiero actual"
                  value={credit.payment}
                  edit={(value) => updateCredit('payment', value)}
                  help="Opcional. Déjalo vacío para estimar la cuota a partir del saldo, tasa y plazo."
                />
                <Field
                  label="Seguros mensuales actuales"
                  value={credit.insurance}
                  edit={(value) => updateCredit('insurance', value)}
                />
              </ResponsiveColumns>
              <Field
                label="Fecha de comparación"
                value={credit.date}
                edit={(value) => updateCredit('date', value)}
                date
                help="Usa una fecha de cuota. Si la omites, se usa hoy en Chile."
              />
              {currency === 'UF' ? (
                <>
                  <Button
                    label={expensesInPesos ? 'Ingresar gastos en UF' : 'Ingresar gastos en pesos'}
                    variant="outline"
                    onPress={() => {
                      edit();
                      setExpensesInPesos(!expensesInPesos);
                      setOffers((previous) =>
                        previous.map((offer) => ({
                          ...offer,
                          expenses: newOffer(offer.id).expenses,
                        })),
                      );
                    }}
                  />
                  <Field
                    label="Valor de la UF en pesos"
                    value={quote}
                    edit={(value) => {
                      edit();
                      setQuote(value);
                    }}
                    help={
                      expensesInPesos
                        ? 'Necesario para convertir los gastos. Ingresa la UF de la fecha indicada, sin puntos de miles.'
                        : 'Opcional para mostrar equivalencias. Ingresa la UF de la fecha indicada, sin puntos de miles.'
                    }
                  />
                </>
              ) : null}
            </Card>
            {offers.map((offer) => (
              <Card key={offer.id} style={styles.stack}>
                <Heading level={2} style={styles.subtitle}>
                  Oferta {offer.id}
                </Heading>
                <ResponsiveColumns>
                  <Field
                    label={'Tasa anual (%) · Oferta ' + offer.id}
                    value={offer.rate}
                    edit={(rate) => updateOffer(offer.id, { rate })}
                  />
                  <Field
                    label={'Años · Oferta ' + offer.id}
                    value={offer.years}
                    edit={(years) => updateOffer(offer.id, { years })}
                  />
                  <Field
                    label={'Meses adicionales · Oferta ' + offer.id}
                    value={offer.months}
                    edit={(months) => updateOffer(offer.id, { months })}
                  />
                  <Field
                    label={'Seguros mensuales · Oferta ' + offer.id}
                    value={offer.insurance}
                    edit={(insurance) => updateOffer(offer.id, { insurance })}
                  />
                  <Field
                    label={'Dinero adicional recibido · Oferta ' + offer.id}
                    value={offer.extra}
                    edit={(extra) => updateOffer(offer.id, { extra })}
                    help="Excluye los gastos financiados. El dividendo nuevo se calcula con la tasa, el plazo y el capital total de la oferta."
                  />
                </ResponsiveColumns>
                <Button
                  label={
                    (expanded.includes(offer.id) ? 'Ocultar' : 'Editar') +
                    ' gastos · Oferta ' +
                    offer.id
                  }
                  variant="outline"
                  onPress={() =>
                    setExpanded((previous) =>
                      previous.includes(offer.id)
                        ? previous.filter((id) => id !== offer.id)
                        : [...previous, offer.id],
                    )
                  }
                />
                {expanded.includes(offer.id) ? (
                  <>
                    <Text style={styles.copy}>
                      Gastos en {expensesInPesos ? 'CLP' : currency}. Anota cada gasto una vez y
                      elige cómo se paga.
                    </Text>
                    {offer.expenses.map((expense, index) => {
                      const label = refinanceExpenseLabels[index];
                      function update(patch: Partial<typeof expense>) {
                        updateOffer(offer.id, {
                          expenses: offer.expenses.map((item, position) =>
                            position === index ? { ...item, ...patch } : item,
                          ),
                        });
                      }
                      return (
                        <View key={label} style={styles.stack}>
                          <Field
                            label={label + ' · Oferta ' + offer.id}
                            value={expense.amount}
                            edit={(amount) => update({ amount })}
                          />
                          <Button
                            label={(expense.financed ? 'Financiado' : 'Al contado') + ' · ' + label}
                            variant="outline"
                            accessibilityLabel={
                              (expense.financed ? 'Financiado' : 'Al contado') +
                              ' · ' +
                              label +
                              ' · Oferta ' +
                              offer.id +
                              '. Cambiar forma de pago'
                            }
                            onPress={() => update({ financed: !expense.financed })}
                          />
                        </View>
                      );
                    })}
                  </>
                ) : null}
                {offers.length > 1 ? (
                  <Button
                    label={'Eliminar oferta ' + offer.id}
                    variant="outline"
                    onPress={() => {
                      edit();
                      setOffers((previous) => previous.filter(({ id }) => id !== offer.id));
                      setExpanded((previous) => previous.filter((id) => id !== offer.id));
                    }}
                  />
                ) : null}
              </Card>
            ))}
            {offers.length < 3 ? (
              <Button label="Agregar oferta" variant="outline" onPress={addOffer} />
            ) : null}
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <Button label="Comparar refinanciamiento" onPress={simulate} />
          </View>
        )}
        <CalculatorExplainer
          {...refinanceExplainer}
          faqs={refinanceFaqs}
          relatedLinks={refinanceRelatedLinks}
        />
        <AppLink
          href={routes.prepayment}
          textStyle={styles.link}
          onPress={() =>
            void analytics.track({
              name: 'related_calculator_opened',
              from: 'refinance',
              to: 'prepayment',
            })
          }
        >
          Simular un prepago hipotecario
        </AppLink>
        <AppLink
          href={routes.mortgage}
          textStyle={styles.link}
          onPress={() =>
            void analytics.track({
              name: 'related_calculator_opened',
              from: 'refinance',
              to: 'mortgage',
            })
          }
        >
          Simular un crédito hipotecario
        </AppLink>
      </ToolPageLayout>
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  title: { color: colors.primary, fontWeight: '700', fontSize: 26, lineHeight: 32 },
  subtitle: { color: colors.primary, fontWeight: '700', fontSize: 18 },
  link: { color: colors.secondary, fontWeight: '600', paddingVertical: 12 },
  copy: { color: colors.mutedText, lineHeight: 21 },
  error: { color: colors.danger },
});
