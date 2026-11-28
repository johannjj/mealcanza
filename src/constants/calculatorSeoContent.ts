import { routes } from '@/navigation/routes';
import type { Faq } from '@/components/results/CalculatorExplainer';

export const mortgageFaqs: Faq[] = [
  {
    question: '¿Qué es el dividendo hipotecario?',
    answer:
      'Es la cuota mensual del crédito: una parte amortiza capital y otra paga interés. En Chile suele pactarse en UF y cobrarse en pesos. Esta estimación no incluye seguros ni gastos operacionales.',
  },
  {
    question: '¿Cómo influye la UF en el dividendo?',
    answer:
      'Si el dividendo está en UF, una UF más alta significa más pesos al mes, aunque el crédito en UF no cambie. El simulador convierte el resultado con la UF de referencia del día.',
  },
  {
    question: '¿El dividendo incluye seguros?',
    answer:
      'No. El resultado es un dividendo referencial del crédito (sistema francés). Seguros de desgravamen, incendio u otros gastos operacionales no están incluidos.',
  },
  {
    question: '¿Qué tasa debo ingresar?',
    answer:
      'Usa una tasa anual referencial que hayas visto en cotizaciones o simuladores bancarios. La tasa real depende del banco, tu perfil y el producto.',
  },
  {
    question: '¿Qué ocurre si aumento el pie?',
    answer:
      'Al subir el pie baja el monto a financiar y, en general, también el dividendo. También puede mejorar las condiciones que ofrezca un banco, aunque eso no se modela aquí.',
  },
  {
    question: '¿Es mejor 20, 25 o 30 años?',
    answer:
      'Plazos más largos suelen bajar la cuota mensual pero aumentan el interés total. Plazos más cortos suben la cuota y reducen el costo financiero. Compara ambos efectos antes de decidir.',
  },
  {
    question: '¿El resultado garantiza aprobación bancaria?',
    answer:
      'No. Es una estimación educativa. Cada institución aplica sus propias políticas de riesgo, renta y documentación.',
  },
];

export const incomeRequiredFaqs: Faq[] = [
  {
    question: '¿Por qué se usa 25%, 30% o 35%?',
    answer:
      'Son bandas orientativas de carga financiera del dividendo sobre la renta líquida. 25% suele ser más holgado; 30% ajustado; 35% más tensionado. No son reglas oficiales de un banco.',
  },
  {
    question: '¿Se considera la renta familiar?',
    answer:
      'Puedes usar la renta líquida conjunta si ambos ingresos se considerarían en una evaluación real. La herramienta no distingue automáticamente cotitulares.',
  },
  {
    question: '¿Se incluyen otros créditos?',
    answer:
      'En esta calculadora el foco es la renta necesaria para sostener el dividendo con el porcentaje de carga elegido. Otros créditos se evalúan mejor en Capacidad de pago.',
  },
  {
    question: '¿El banco puede usar otro criterio?',
    answer:
      'Sí. Los bancos combinan carga financiera, historial, estabilidad laboral y políticas internas. El resultado aquí es referencial.',
  },
];

export const refinanceFaqs: Faq[] = [
  {
    question: '¿El ahorro mensual garantiza que conviene refinanciar?',
    answer:
      'Una cuota menor puede aumentar el costo total si extiendes el plazo. Compara todos los pagos futuros e incluye gastos y seguros.',
  },
  {
    question: '¿Qué tasa nueva debo usar?',
    answer:
      'Usa la tasa anual nominal de tu oferta. Los valores iniciales del simulador son hipotéticos y sirven para explorar el cálculo.',
  },
  {
    question: '¿Se incluyen todos los costos del banco?',
    answer:
      'Ingresa cada gasto informado por el acreedor y elige si se paga al contado o se financia. Confirma la comisión de prepago y el saldo con el certificado de liquidación.',
  },
];

export const affordabilityFaqs: Faq[] = [
  {
    question: '¿Qué es el margen mensual?',
    answer:
      'Es una estimación de lo que quedaría tras restar créditos, gastos fijos, vivienda actual y $150.000 por cada carga o hijo a tu renta líquida.',
  },
  {
    question: '¿El dividendo sugerido es lo máximo que me prestarían?',
    answer:
      'No. Es el 25% del margen que queda después de tus cargas, no el máximo que un banco aprobaría.',
  },
  {
    question: '¿Debo incluir el arriendo actual?',
    answer:
      'Si hoy pagas arriendo y al comprar dejarías de pagarlo, puedes reflejarlo en el costo de vivienda actual para no duplicar la carga al simular.',
  },
];

export const mortgageRelatedLinks = [
  { label: 'Calcular la rentabilidad de una propiedad en arriendo', href: routes.propertyYield },
  { label: 'Simular un prepago hipotecario', href: routes.prepayment },
  { label: '¿Qué es la UF en Chile?', href: routes.learnUf },
  { label: 'Refinanciar crédito hipotecario', href: routes.refinance },
  { label: 'Carga financiera del dividendo', href: routes.learnLoad },
  { label: '¿Cuánto debería ganar?', href: routes.incomeRequired },
];

export const incomeRelatedLinks = [
  { label: 'Simular crédito hipotecario', href: routes.mortgage },
  { label: '¿Qué es la UF en Chile?', href: routes.learnUf },
  { label: 'Capacidad de pago', href: routes.affordability },
  { label: 'Carga financiera', href: routes.learnLoad },
];

export const refinanceRelatedLinks = [
  { label: 'Guía para refinanciar un crédito hipotecario', href: routes.learnRefinance },
  { label: 'Cómo funciona la UF en Chile', href: routes.learnUf },
];

export const affordabilityRelatedLinks = [
  { label: '¿Cuánto debería ganar?', href: routes.incomeRequired },
  { label: 'Simular crédito', href: routes.mortgage },
  { label: 'Carga financiera', href: routes.learnLoad },
];

type ExplainerSection = { heading: string; body: string };

export const mortgageExplainer = {
  title: 'Cómo funciona el simulador',
  intro:
    'El cálculo estima un dividendo con el sistema francés: cuotas fijas durante el plazo, con una tasa anual convertida a mensual. No es una cotización de un banco.',
  sections: [
    {
      heading: 'Qué es el dividendo hipotecario',
      body: 'Es la cuota mensual del crédito, con capital e interés. En Chile casi siempre se pacta en UF y se paga en pesos según la UF del día. Este resultado no suma seguros de desgravamen, incendio ni gastos operacionales.',
    },
    {
      heading: 'Cómo influye la UF',
      body: 'El monto a financiar queda en UF: valor de la propiedad menos el pie. La tasa y el plazo definen el dividendo en UF. Al pasarlo a pesos se usa la UF de referencia: si la UF sube, pagas más pesos por el mismo dividendo, sin haber pedido un crédito mayor.',
    },
    {
      heading: 'Cómo afectan la tasa y el plazo',
      body: 'Una tasa anual más baja reduce la cuota y el interés total. Un plazo más largo, como 25 o 30 años, suele bajar el dividendo mensual, pero aumentas el interés pagado en todo el crédito. Un plazo más corto sube la cuota y suele reducir ese costo financiero.',
    },
    {
      heading: 'Qué porcentaje del sueldo revisar',
      body: 'Una referencia frecuente en Chile es que el dividendo ronde el 25% al 30% de la renta líquida. Sobre 35% el presupuesto suele quedar más ajustado. No es una regla bancaria: cada institución evalúa historial, estabilidad y otras deudas.',
    },
  ] as ExplainerSection[],
  whatItCalculates:
    'Estima un dividendo hipotecario referencial con sistema francés, usando valor de propiedad, pie, tasa, plazo y UF.',
  dataUsed:
    'Propiedad y pie en UF, tasa anual, plazo, renta líquida, otros créditos mensuales y UF del día (o valor de respaldo).',
  howToRead:
    'El número principal es el dividendo estimado. El Índice ¿Me alcanza? resume el equilibrio mensual de forma referencial.',
  limitations:
    'No incluye seguros, gastos operacionales ni políticas de un banco. No garantiza aprobación crediticia.',
};

export const refinanceExplainer = {
  title: 'Cuándo conviene refinanciar un crédito hipotecario',
  whatItCalculates:
    'Compara el dividendo, los intereses, los seguros, el costo total y el plazo frente a hasta tres ofertas.',
  dataUsed:
    'Usa tasa nominal fija y cuotas mensuales calculadas por sistema francés. Los gastos al contado se suman una vez al inicio. Los gastos financiados se incorporan al nuevo capital y se pagan a través de las cuotas.',
  howToRead:
    'Para comparar, se resta del total pagado el dinero adicional recibido. La recuperación definitiva es el primer mes desde el cual el ahorro acumulado cubre los gastos y se mantiene hasta el término de ambos créditos. Para medirla se carga el gasto inicial y se excluye de los pagos la parte del capital asociada al gasto financiado y al dinero adicional, manteniendo sus intereses.',
  limitations:
    'Estimaciones en la misma moneda contractual, con seguros constantes, sin descuento a valor presente ni proyección de la UF. Confirma el saldo, los intereses devengados, la comisión y los gastos en el certificado de liquidación y en la oferta del acreedor.',
  sections: [
    {
      heading: 'Reducir el dividendo o el plazo',
      body: 'Extender el plazo puede bajar la cuota de inmediato y aumentar el total que pagas. Para distinguir ambos efectos, compara el costo total y la diferencia mensual por separado.',
    },
  ] as ExplainerSection[],
};

export const affordabilityExplainer = {
  title: 'Cómo funciona',
  intro:
    'La calculadora parte de tu renta líquida y resta cargas mensuales para estimar un margen disponible y un dividendo prudente.',
  sections: [
    {
      heading: 'Cómo se calcula el margen mensual',
      body: 'Se restan créditos, gastos fijos, costo de vivienda actual y $150.000 por cada carga o hijo que indiques. Ese monto por carga es una referencia fija de la herramienta, no un gasto que escribes tú. Lo que queda es un margen mensual estimado.',
    },
    {
      heading: 'Qué es el dividendo sugerido',
      body: 'Es el 25% del margen que queda, no el 25% de tu sueldo. Sirve para no destinar todo el margen a la vivienda. No es lo máximo que un banco podría aprobar.',
    },
    {
      heading: 'Cómo usar el resultado',
      body: 'Si el margen es ajustado, conviene revisar otras cargas o simular una propiedad con menor valor. Si es holgado, puedes cruzarlo con el simulador de crédito o la renta necesaria.',
    },
  ] as ExplainerSection[],
  whatItCalculates:
    'Estima un margen mensual y un dividendo máximo sugerido a partir de tu renta y cargas.',
  dataUsed:
    'Sueldo líquido, costo de vivienda actual, créditos, gastos fijos y $150.000 estimados por cada carga o hijo.',
  howToRead:
    'El margen es lo que quedaría tras tus cargas. El dividendo sugerido es el 25% de ese margen, no de la renta completa.',
  limitations:
    'No reemplaza evaluación crediticia. No incluye todos los gastos reales del hogar. Los $150.000 por carga son una estimación interna, no un arancel oficial.',
};

export const incomeRequiredExplainer = {
  title: 'Cómo funciona',
  intro:
    'Primero se estima el dividendo de la propiedad con sistema francés; luego se calcula qué renta líquida necesitarías según el porcentaje de carga elegido.',
  sections: [
    {
      heading: 'Cómo se calcula la renta necesaria',
      body: 'Se obtiene el monto a financiar (propiedad menos pie), se aplica tasa y plazo para estimar el dividendo, y se divide por el porcentaje de carga seleccionado (25%, 30% o 35%).',
    },
    {
      heading: 'Qué significa 25%, 30% y 35%',
      body: 'Son bandas orientativas de cuánto de tu renta líquida iría al dividendo. 25% suele ser más holgado; 30% ajustado; 35% más tensionado. No son reglas oficiales de un banco.',
    },
    {
      heading: 'Cómo ajustar pie y plazo',
      body: 'Un pie mayor o un plazo más largo pueden bajar el dividendo y, por tanto, la renta necesaria. Compara escenarios antes de fijar un presupuesto.',
    },
  ] as ExplainerSection[],
  whatItCalculates:
    'Estima la renta líquida necesaria para sostener un dividendo con un porcentaje de carga elegido.',
  dataUsed: 'Propiedad, pie, tasa, plazo, UF y porcentaje máximo de carga financiera.',
  howToRead:
    'El número principal es la renta estimada. Compara 25%, 30% y 35% para ver escenarios más conservadores o ajustados.',
  limitations:
    'Es referencial. No garantiza aprobación ni incluye seguros u otros costos.',
};
