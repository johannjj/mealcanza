# Hoja de ruta de calculadoras inmobiliarias

Auditoría del 28 de noviembre de 2026. La fase 1 fue aprobada e implementada localmente. Las fases 2 y 3 siguen pendientes. El registro de implementación se encuentra al final.

## Resumen ejecutivo

Priorizar el prepago permite responder cuánto interés ahorra un abono, cuánto cuesta y cómo cambia el dividendo o el plazo. Construirlo sobre el sitio estático y el sistema francés existentes. A continuación, ampliar refinanciamiento en su URL actual y, por último, incorporar rentabilidad de arriendo. El objetivo es aumentar el uso útil de las calculadoras y el tráfico orgánico cualificado, con bajo costo operativo y una base de medición para futuras decisiones de negocio.

Search Console aportado por el usuario registra 1.060 impresiones y 6 clics en unos tres meses. Capacidad de pago y renta necesaria muestran posiciones medias de 8,7 y 8,4, frente a 81,3 del hipotecario general. Esto justifica probar intenciones más concretas, pero la muestra no permite atribuir mejoras a cambios SEO ni estimar tráfico futuro. Las consultas candidatas del encargo quedan como hipótesis. Sin acceso a una herramienta de volúmenes o a la propiedad de Search Console, la demanda y competencia quedan pendientes de validación.

## Estado y arquitectura

- Git desde Linux mostró la rama `feature/seo1`, alineada con su referencia local `origin/feature/seo1`, en `abfab1b` y con árbol limpio antes de documentar. El acceso auxiliar con Git de Windows produjo lecturas discrepantes de archivos a través de UNC. Se tomó Git de WSL como referencia.
- No se encontró `AGENTS.md` en la raíz ni en los directorios superiores inmediatos. Las referencias del proyecto incluyen README, [arquitectura](ARCHITECTURE.md), [SEO y Amplify](DEPLOY_SEO.md), [informe SEO](INFORME_SEO.md), [analítica y privacidad](../ANALYTICS_PRIVACY.md) y la regla mobile-first en `.cursor/rules/mobile-first.mdc`. Parte del documento de arquitectura describe una integración de analítica anterior a la actual.
- Expo SDK 52, Expo Router 4, React Native Web, TypeScript estricto, React Hook Form y Zod. Las rutas en `src/app` montan pantallas en `src/features`, las utilidades puras viven en `src/utils`, y el sitio se exporta a HTML por ruta con destino AWS Amplify. El dominio canónico es `https://mealcanza.cl`.
- Reutilizar `ToolPageLayout`, `Breadcrumbs`, `Heading`, tarjetas, `FormField`, `FormSection`, controles UF/moneda/tasa/entero, `ScenarioComparison`, `ResultMetric`, `CalculatorExplainer` y enlaces relacionados según sus contratos. Mantener una columna móvil y columnas responsivas donde quepan, controles táctiles de 48 px y orden lógico de foco.
- Ya existen cuatro calculadoras, el índice de Vivienda, guías de UF, carga financiera y refinanciamiento, formato chileno, edición de una simulación, infraestructura opcional de historial local y compartir, metadatos, breadcrumbs, analítica y validación SEO. No hay un motor encontrado para tablas de amortización, prepago ni rentabilidad. No hace falta duplicar las herramientas existentes ni agregar infraestructura.
- `calculateFrenchMonthlyPayment` soporta tasa cero, recibe años y divide la tasa nominal por 12. Puede reutilizarse con meses/12 tras validar entradas. El simulador hipotecario existente convierte a CLP antes de calcular. Las nuevas herramientas calcularán en la moneda contractual y convertirán al mostrar.
- `getCurrentUf` consulta mindicador.cl con timeout de 10 segundos y caché de una hora. Su respaldo fijo de 40.600 lleva una fecha generada en el momento, que no certifica vigencia. La nueva UI debe distinguir fuente, valor y fecha, evitar afirmar vigencia si falta fecha real de origen y permitir simular en UF o CLP sin consultar el servicio. Si falla, omitir la equivalencia automática y ofrecer reintento. La equivalencia es referencial a una fecha.
- Refinanciamiento existe en `/vivienda/refinanciar`, con redirect legado desde `/refinance`. El motor compara dividendo actual informado con la cuota francesa de una tasa nueva al mismo plazo. Proyecta el diferencial mensual y recuperación simple de un costo agregado. El ahorro de plazo restante devuelto por el motor es bruto. La recomendación y presentación tienen lógica aparte y pruebas existentes. Se necesitan flujos por período para plazos distintos y separación de intereses, seguros y gastos. Para la fase 2 revisar compatibilidad de borradores e historial con los nuevos campos y conservar la URL.

## Arquitectura y fórmulas propuestas

Motor nuevo de amortización en meses enteros con tasa nominal anual, filas por período y operación en una sola moneda. Incorporar interfaces compartidas cuando haya un segundo consumidor real. Mantener intactas las fórmulas y llamadas de las calculadoras actuales durante prepago.

- Cuota francesa `Q = P × r / (1 − (1+r)^−n)` con `r = tasa anual porcentual / 1200` y `Q = P/n` si la tasa es cero. Interés por mes `I = saldo inicial × r`. Pago efectivo `min(Q, saldo inicial + I)`. Capital amortizado `pago efectivo − I`, saldo final `saldo inicial − capital amortizado`. La última cuota puede ser menor. Limitar horizonte y magnitudes, rechazar no finitos y cuotas insuficientes para amortizar, y aplicar una tolerancia explícita al residuo numérico. Redondear para presentar, con precisión interna completa.
- Prepago. Saldo posterior `P − abono`. Base con saldo actual y plazo restante. Reducir dividendo recalculando al mismo plazo. Reducir plazo conservando la cuota base hasta liquidar, con última cuota ajustada. Prepago total deja saldo y cuotas futuras en cero. Ahorro neto financiero `interés pendiente base − interés pendiente nuevo − comisión − otros costos incrementales`. Desembolso inicial `abono + comisión + otros costos aplicables`. El capital adelantado se muestra por separado. Los seguros se desglosan y se excluyen del ahorro financiero principal. Los intereses devengados antes del abono deben representarse por separado si el banco los informa, comparando la misma fecha para evitar doble conteo. Un resultado negativo debe permanecer visible.
- Refinanciamiento. Costo por escenario `Σ(capital + intereses + seguros) + gastos iniciales`, con capital inicial equivalente en la primera versión. Ahorro neto `costo actual − costo nuevo`. Recuperación desde la primera fecha en que el ahorro acumulado cubre gastos, alineando meses y llevando a cero los pagos de cada crédito al liquidarse. Si el acumulado vuelve a ser negativo, mostrarlo junto al costo total. La comparación inicial es en valores de la moneda contractual, sin descuento temporal.
- Rentabilidad. Ingreso bruto anual `12 × arriendo` y efectivo `(12 − meses vacantes) × arriendo`. Ingreso operacional neto `ingreso efectivo − gastos operacionales`. Rentabilidades bruta y neta como ingreso bruto y operacional neto sobre valor de referencia de la propiedad. Flujo de caja anual `ingreso operacional neto − servicio anual de deuda` y mensual como promedio. Retorno de caja sobre capital invertido `flujo anual / efectivo invertido`. Patrimonio `valor − deuda`. Si los gastos fijos anuales más deuda son `G` y los gastos proporcionales al arriendo efectivo son `a`, arriendo de equilibrio `G / ((12 − vacancia) × (1 − a))`, cuando hay meses ocupados y `a < 1`. Una proyección posterior usa `valor inicial × (1 + plusvalía)^años` y valor de salida neto de deuda, gastos e impuestos explícitos. Mantener separados flujo, amortización y plusvalía no realizada. Mostrar la base del porcentaje para compra y propiedad existente.

Ejemplo de referencia para pruebas independientes. Con 2.000 UF, 4,8% nominal, 120 meses, abono de 400 UF y comisión de 6 UF en una fecha de cuota, la base es 21,0181 UF de dividendo y 522,1750 UF de interés total. Reducir cuota da 16,8145 UF y un ahorro neto de 98,4350 UF. Mantener cuota da 91 meses, última cuota de 20,2248 UF y ahorro neto de 204,3189 UF. Un segundo caso de control, 1.200 UF a 0% en 12 meses y abono de 250 UF, deja 9 pagos de 100 y una última cuota de 50 al mantener dividendo.

## Fase 1 · Prepago hipotecario

**Interfaz.** Vivienda → Prepago hipotecario → formulario con ejemplo visible y selector UF/CLP → «Comparar escenarios» → ahorro neto, reducción de plazo y cambio de cuota → evolución del saldo → amortización desplegable → fórmula, supuestos, preguntas frecuentes y enlaces.

**MVP.** Entrada de saldo, tasa, años y meses restantes, abono, comisión y otros gastos incrementales en la misma moneda, y seguros separados. Saldo informado a la fecha de prepago simulada, inmediatamente después de una cuota. Fecha de referencia para proyectar término con calendario chileno y regla de fin de mes, sin proyectar el saldo desde una fecha anterior. Dividendo financiero calculado. Mostrar base, dos alternativas de prepago parcial y resultado de liquidación cuando el abono iguale el saldo. Comparar saldo anterior/posterior, montos, plazo, fecha de término, intereses, costos y ahorro neto. Evolución del saldo con alternativa textual y tabla desplegable accesible. Completar portada HTML estática y enlaces desde Vivienda, con enlaces salientes a refinanciamiento, crédito y guía UF.

**Después.** Cuota financiera informada por el usuario con diagnóstico de coherencia entre saldo, tasa y plazo. Proyección hasta una fecha futura de abono, intereses entre vencimientos, múltiples abonos, seguros variables y escenarios de tasas. Estas extensiones requieren más datos del contrato. Para el MVP se compara una tasa fija con periodicidad mensual.

**Archivos previstos.** Crear `src/app/vivienda/prepago-hipotecario.tsx`, `src/features/prepayment/`, `src/utils/prepaymentCalculations.ts`, `src/utils/amortization.ts` y pruebas correspondientes. Revisar `src/navigation/routes.ts`, `src/config/indexableRoutes.ts`, `src/config/modules.ts`, `src/app/vivienda/index.tsx`, `src/constants/seo.ts`, `src/constants/calculatorSeoContent.ts`, `scripts/seo.config.mjs` y sitemap generado. Si se agrega la medición, tocar el contrato y adaptadores de Analytics, los enlaces de la nueva herramienta y `ANALYTICS_PRIVACY.md`.

## Fase 2 · Refinanciamiento

**Interfaz.** Ruta actual → «Tu crédito» y «Una oferta nueva» → costos desglosados → comparación de cuota, plazo y ahorro neto → recuperación de gastos y tablas de saldos. Mostrar explícitamente cuando baja el dividendo y sube el costo total.

**MVP.** Una oferta en la misma moneda, tasa y plazo independientes, seguros separados, tasación, notaría, Conservador de Bienes Raíces, comisión y otros gastos. Comparación por período y recomendación coherente con costo total. Después, hasta tres ofertas, gastos financiados, tasas variables y valor presente como escenario.

**Archivos previstos.** `src/features/refinance/`, `src/utils/refinanceCalculations.ts`, `src/utils/refinanceRecommendation.ts`, tipos, validaciones, pruebas de refinanciamiento, contrato de historial según migración y contenido SEO de la URL existente.

## Fase 3 · Rentabilidad inmobiliaria

**Interfaz.** Vivienda → Rentabilidad inmobiliaria → «Evaluar compra» o «Ya tengo la propiedad» → propiedad, arriendo, vacancia y gastos → financiamiento opcional → rentabilidad, flujo y arriendo de equilibrio → desglose del patrimonio y escenarios.

**MVP.** Compra, contado/crédito y propiedad existente. Valor de compra o actual, costos iniciales, arriendo, vacancia, gastos operacionales y deuda. Mostrar ingresos, rentabilidad bruta y neta, flujo, retorno sobre efectivo cuando se conozca y amortización/patrimonio. Después, escenarios optimista/base/conservador, crecimiento de arriendo, plusvalía, inflación, venta, costos e impuestos explícitos. Los beneficios DFL2 no se presuponen.

**Archivos previstos.** Crear ruta `src/app/vivienda/rentabilidad-inmobiliaria.tsx`, feature `src/features/property-yield/`, utilidades y pruebas. Registrar navegación, catálogo, SEO y Analytics siguiendo los patrones de prepago.

## Fuentes oficiales y alcance legal

Consultadas el 28 de noviembre de 2026. El artículo 10 contempla, en las operaciones y para los deudores que describe, un umbral de capital original de hasta 5.000 UF y exige consentimiento bajo 10% del saldo. Señala topes de un mes de intereses para operaciones no reajustables y de un mes y medio para reajustables sobre el capital prepagado, además de contemplar intereses hasta el pago efectivo. Los topes dependen del régimen aplicable. [Ley 18.010, art. 10, Ley Chile](https://www.bcn.cl/leychile/navegar?idNorma=29438&idParte=8101667&idVersion=2021-12-24)

La elección de plazo o dividendo depende de la escritura. El tipo de crédito también cambia el tratamiento de cargos y fechas. La CMF distingue los créditos en letras y advierte sobre contratos antiguos. Por eso el MVP usa un monto de comisión informado por la persona, idealmente desde su certificado, presenta alternativas como escenarios y deja la elegibilidad contractual fuera del cálculo. [CMF Educa, adelantar pagos](https://www.cmfchile.cl/educa/621/w3-article-27379.html) · [CMF Educa, costos del prepago](https://www.cmfchile.cl/educa/621/w3-article-27382.html)

La UF es reajustable. Una equivalencia con UF de una fecha sirve de referencia para leer el resultado, y puede diferir del equivalente en pesos a futuro. [Banco Central, serie diaria de UF](https://si3.bcentral.cl/siete/ES/Siete/Cuadro/CAP_PRECIOS/MN_CAP_PRECIOS/UF_IVP_DIARIO?idSerie=F073.UFF.PRE.Z.D)

## SEO, medición y pruebas

- URL, title, descripción, canonical y un H1 permanente por herramienta. Renderizar en HTML inicial explicación, ejemplo chileno, enlaces y preguntas visibles cuando sean útiles. Reusar PageSeo y breadcrumbs. Validar JSON-LD contra contenido visible y conservar canónicas y redirects. Mantener una URL por intención. Usar Search Console cuando haya acceso para validar consultas, impresiones y clics, y GA4 para medir uso.
- GA4 ya tiene un tracker de página, inicialización web y repositorio no-op para plataformas sin GA. Conservar `calculator_started`, `calculator_completed` y `related_calculator_opened` para continuidad. Para prepago, marcar inicio en la primera interacción humana y completar tras submit válido con nuevo resultado, evitando doble clic y duplicados por render. Proponer `calculator_view` solo si se requiere identificar vistas de herramienta fuera del page_view y deduplicarlo por visita/sesión de ruta según especificación. Agregar `scenario_compared` y `amortization_viewed` en acciones deliberadas. Permitir únicamente identificador de herramienta y escenario como enums y, para enlaces, origen y destino. GA4 debería configurar `calculator_completed` como evento clave si se aprueba como objetivo de uso. Mantener el resto como eventos diagnósticos. Evitar PII, cifras, tasas, parámetros de simulación y query strings.
- Pruebas de fase 1. Casos de tasa o abono cero, abono total o excedido, costos mayores que ahorro, negativos, NaN/infinito, plazo inválido, cuota insuficiente en el motor, última cuota parcial, residuo, UF/CLP y caída de UF. Contrastar resultados con cálculos de referencia independientes. Verificar HTML, sitemap, canonical, un H1, links y redirects; revisar móvil, desktop, teclado, hidratación, eventos y las cuatro herramientas anteriores.
- Fase 2. Agregar regresiones de plazos cruzados, costo total mayor pese a menor cuota, nunca recuperación, costos nulos y borradores legados. Fase 3. Agregar contado, vacancia total, flujo negativo, deuda extinguida, denominador cero y propiedad existente.

## Estimación y decisiones

Estimación en días de trabajo, incluyendo desarrollo, redacción, pruebas y revisión funcional. Fase 1, 4–6 días. Fase 2, 4–6 días. Fase 3, 5–8 días. El estimado excluye el tiempo de aprobación y el trabajo posterior al MVP. Secuencia: validar y aprobar fase 1, implementar y revisar; aprobar y ejecutar fase 2; aprobar y ejecutar fase 3.

Riesgos principales: diferencias entre fecha de corte y fecha efectiva de prepago, comisiones contractuales, falsa precisión de UF, divergencia por redondeo bancario, incompatibilidad de borradores en refinanciamiento, sesgo de usar flujo mensual como ahorro total, SEO sin demanda validada y medición duplicada. Dependencias: saldo y condiciones del banco, dato de UF fechado para conversiones, permisos de Search Console/GA4 para verificar datos reales y un navegador para validar hidratación y teclado.

Alcance aprobado para la fase 1: tasa fija, fecha de corte en día de cuota, cuota calculada, comisión manual, seguros separados, conversión con UF fechada y medición sin valores financieros. También se aprobó `calculator_completed` como evento clave propuesto. Su configuración en la propiedad GA4 queda pendiente de acceso.

## Registro de la auditoría

- Archivo creado: `docs/roadmap-calculadoras-inmobiliarias.md`.
- En WSL, typecheck correcto y Jest correcto, 15 suites y 54 pruebas.
- `seo:check` sobre el `dist` preexistente pasó con 13 rutas y 0 avisos. `npm run build:production` pasó en una copia temporal de WSL, exportó 20 rutas HTML y validó 13 rutas indexables sin avisos.
- No se verificaron en navegador hidratación, teclado, móvil/desktop ni recepción de Analytics en GA4.
## Registro de implementación · Fase 1

- Se incorporaron la ruta `/vivienda/prepago-hipotecario`, su pantalla, el motor puro en `src/utils/amortization.ts` y `src/utils/prepaymentCalculations.ts`, y los casos de prueba independientes en `src/__tests__/prepaymentCalculations.test.ts`. La cuota de prepago usa una forma numéricamente estable de la fórmula francesa. El simulador de refinanciamiento conserva su comportamiento y URL.
- La navegación añadió la ruta a `src/app/_layout.tsx`, `src/navigation/routes.ts`, el catálogo de Vivienda y sus enlaces, `src/types/modules.ts` y `src/constants/relatedCalculators.ts`. La capa SEO incluyó `src/constants/seo.ts`, `src/config/indexableRoutes.ts`, los scripts SEO y `public/sitemap.xml`.
- El servicio y el tipo UF preservan el dato de fecha del proveedor por separado, con cobertura en `src/__tests__/ufService.test.ts`. La conversión es opcional y se puede reintentar tras una caída. Los montos se calculan en la moneda contractual y los seguros se muestran aparte.
- La medición amplió `AnalyticsRepository` y `GoogleAnalyticsRepository`. Se documentó la configuración en `ANALYTICS_PRIVACY.md`. Los eventos de inicio, finalización, escenario, amortización y enlaces relacionados usan identificadores categóricos.
- Pasaron `npm run typecheck`, Jest con 16 suites y 71 pruebas, y `npm run build:production`. Se exportaron 21 rutas HTML y `npm run seo:check` comprobó 14 rutas indexables sin avisos.
- En Edge headless se verificaron los anchos móvil (390 px) y escritorio (1280 px), el enlace desde Vivienda, la activación con Enter, el prepago parcial en UF, la liquidación en CLP, el detalle de amortización, la caída y el reintento de UF con respuestas simuladas, y la apertura de las cuatro calculadoras existentes. Durante la prueba no se registraron errores de ejecución ni de hidratación.
- Con un ID de prueba y el envío externo bloqueado, la cola local de GA registró una vista de la nueva ruta y los eventos de inicio, finalización, comparación y amortización una vez cada uno. La cola contenía solo los parámetros categóricos previstos para esos eventos.
- Quedan pendientes la configuración y recepción de eventos en la propiedad real de GA4, la validación de demanda SEO y la revisión de alcance de la fase 2.


## Auditoría final de la fase 1 · 28 de noviembre de 2026

### Caso financiero independiente

Se tomó una tasa nominal mensual de 0,003325 y una UF hipotética de $40.600. El desembolso de $30.000.000 equivale a 738,91625616 UF, el 27,37% del saldo informado. Quedan 1.961,08374384 UF (equivalente de $79.620.000 con esa UF). Sin costos adicionales, la reducción del interés pendiente es el ahorro neto. El abono reduce capital y se muestra como desembolso.

Se calculó la cuota con el factor de anualidad, el plazo corto con `ceil(−log(1 − saldo nuevo × tasa mensual / cuota original) / log(1 + tasa mensual))` y la última cuota a partir del saldo cerrado al mes anterior más su interés. Para cada escenario se restó el saldo inicial de la suma de cuotas futuras. Estos valores se contrastaron con el motor y el navegador:

- Seguir pagando. Dividendo y última cuota 14,23669075 UF ($578.010). Plazo 300 meses. Interés 1.571,00722405 UF ($63.782.893). Ahorro 0.
- Reducir dividendo. Dividendo y última cuota 10,34049733 UF ($419.824). Plazo 300 meses. Interés 1.141,06545501 UF ($46.327.257). Ahorro 429,94176903 UF ($17.455.636).
- Reducir plazo. Dividendo 14,23669075 UF ($578.010). Plazo 185 meses, 115 menos. Interés 665,89269236 UF ($27.035.243). Ahorro 905,11453169 UF ($36.747.650). Última cuota 7,42533878 UF ($301.469).

Las cifras en pesos de este registro fijan la UF en $40.600 para comparar. La pantalla identifica el valor ingresado y explica que la equivalencia de cuotas futuras depende de la UF. Las filas amortizan el saldo de cada escenario y cierran en cero. El último renglón del plazo corto muestra 7,43 UF de cuota y saldo 0 UF. La pantalla explica las diferencias de 0,01 UF debidas al redondeo independiente de capital, interés y cuota.

### Correcciones y revisión del diff

- `PrepaymentScreen.tsx` permite ingresar el abono en CLP para una deuda en UF con cotización explícita, admite CLP entero con agrupación chilena, muestra la última cuota y aclara los supuestos monetarios y de redondeo. Deduplica finalizaciones consecutivas por valores efectivos, incluso si el mismo número se escribe de otra forma.
- `HomeScreen.tsx` usa enlaces HTML de las tarjetas del catálogo. `calculatorSeoContent.ts` enlaza desde el simulador hipotecario. `useResponsive.ts` estabiliza el primer render en web antes de medir el viewport para evitar que el HTML estático y la hidratación usen estructuras distintas.
- Se revisaron archivos versionados y nuevos. Sin cambios en dependencias, datos persistidos, infraestructura o fórmulas de las otras calculadoras. Los cambios compartidos se justifican por navegación, SEO, fecha de UF, Analytics o hidratación. Los cálculos permanecen en memoria y las solicitudes del simulador contienen solo la consulta opcional a la UF y los eventos categóricos.
- Riesgos del modelo: tasa nominal fija, cuota estimada, abono justo después de una cuota, reglas de fecha aproximadas, redondeo distinto al banco y límite numérico en combinaciones de tasa y plazo extremas.

### HTML exportado

- URL y canonical: `https://mealcanza.cl/vivienda/prepago-hipotecario`.
- Title: «Simulador de prepago hipotecario en Chile | Me Alcanza».
- Description: «Calcula cuánto ahorrarías al prepagar tu crédito hipotecario. Compara reducir el plazo o el dividendo en UF o pesos, incluyendo la comisión.».
- H1 único: «Simulador de prepago hipotecario». JSON-LD válido como JSON: `BreadcrumbList` con Inicio, Vivienda y Prepago hipotecario, más `FAQPage` con dos preguntas visibles (opciones de plazo/dividendo y costo). El contenido estático explica sistema francés, supuestos, comisiones, un ejemplo y las preguntas frecuentes.
- Sitemap: entrada canónica incluida, frecuencia mensual y prioridad 0,8. Enlaces de entrada comprobados desde Inicio, Vivienda y el contenido del simulador de crédito. El pie compartido también enlaza desde refinanciamiento, capacidad de pago, renta necesaria y las guías. Salidas editoriales a crédito, refinanciamiento, guía de refinanciamiento y guía UF, más enlaces de navegación y pie.

### Analítica y verificación tras publicación

- `page_view`: entrada en ruta. Envía `page_path`, `page_location` y `page_title`. La ruta registrada excluye query y hash. El script desactiva el page view automático de configuración y el tracker filtra la última ruta.
- `calculator_started`: primera edición, cambio de moneda o envío. `calculator_completed`: simulación válida distinta de la última simulación completada según valores efectivos. Ambos envían solo `calculator_type=prepayment`.
- `scenario_compared`: cambio de escenario con su control. `amortization_viewed`: apertura de la tabla del escenario seleccionado. Ambos envían `calculator_type=prepayment` y `scenario` con valores `base`, `lower_payment`, `shorter_term`, `payoff`. Una reapertura deliberada genera otro evento.
- `related_calculator_opened`: enlace de la pantalla a otra calculadora. Envía `source_calculator=prepayment` y `target_calculator=mortgage|refinance`.
- En Edge con un ID de prueba y envío externo bloqueado se verificaron los seis eventos de prepago. Doble clic y reingreso del mismo valor con otro formato generaron una sola finalización. La navegación a crédito produjo el evento de enlace con el origen y destino esperados.
- En GA4, con permisos de la propiedad, ir a Administrar → Visualización de datos → Eventos y marcar con la estrella `calculator_completed`. Si aún falta en la lista, configurarlo como evento clave por su nombre exacto. Como el nombre es compartido, filtrar por `calculator_type=prepayment` para medir esta herramienta. Tras publicar, confirmar el ID/producto web, abrir la ruta sin bloqueador con datos ficticios, completar una simulación y repetir el clic. En DebugView con modo depuración habilitado o en Tiempo real, confirmar los eventos esperados, una finalización y sus parámetros, y comprobar la tarjeta de eventos clave. Revisar la medición mejorada y cualquier tag externo para descartar vistas duplicadas. [Eventos clave](https://support.google.com/analytics/answer/13128484?hl=es) · [DebugView](https://support.google.com/analytics/answer/7201382?hl=es)

### Fuentes y pendientes manuales

El 27,37% del caso supera el umbral del 10% del saldo. El régimen descrito en el artículo 10 utiliza el capital original, que no se conoce en este caso, hasta 5.000 UF para operaciones y deudores cubiertos. Ante abonos por debajo del 10% corresponde consentimiento. En las operaciones cubiertas, los topes de comisión son un mes de interés sobre el capital prepagado para deuda no reajustable y un mes y medio para reajustable. Verificar escritura, instrumento, fecha de contratación, porcentaje mínimo, opciones de reliquidación, intereses devengados y cargos del certificado. Los mutuos antiguos y los créditos con letras pueden tener condiciones particulares. La comisión cero pertenece al caso de prueba. [Ley 18.010, arts. 10 y 11](https://www.bcn.cl/leychile/navegar?idNorma=29438) · [CMF, derecho de prepago](https://www.cmfchile.cl/educa/621/w3-article-27379.html) · [CMF, costos del prepago](https://www.cmfchile.cl/educa/621/w3-article-27382.html) · [Banco Central, metodología de la UF](https://si3.bcentral.cl/estadisticas/Principal1/Metodologias/EMF/UF_IVP.pdf)

Validación automatizada: TypeScript, 72 pruebas en 16 suites, build de 21 HTML, SEO de 14 URLs con cero avisos y `git diff --check`. Lint completó sin errores y registró advertencias del repositorio. Capturas locales en `.expo/prepayment-audit/`. En Edge, las entradas directas a Prepago y Vivienda, el flujo de escritorio/móvil y las cuatro herramientas existentes no registraron errores en la pasada final. Inicio registró un React #421 recuperable en una pasada con UF simulada. Tres recargas aisladas posteriores no lo reprodujeron. El build anterior a fase 1 sí mostró errores #418/#422 de hidratación en Inicio. Antes de dar cierre operativo en producción, revisar consola en Inicio y Prepago con la red real, confirmar GA4 y HTTP/canonical/sitemap, y contrastar escritura, certificado y UF real para cualquier caso contractual. La publicación y las fases 2 y 3 siguen sujetas a aprobación.


## Implementación de la fase 2 · 28 de noviembre de 2026

**Estado.** Implementada en la copia aislada `mealcanza-fase-2`, rama `codex/refinanciamiento-fase-2`. La fase 1 permanece intacta en el repositorio original. La copia contiene ambas fases para revisión conjunta. La aprobación de publicación, GA4 en la propiedad real y la hidratación de Inicio con la red real siguen pendientes. La fase 3 queda pendiente.

**Auditoría y cambios.** El simulador anterior estimaba una nueva cuota al mismo plazo y calculaba recuperación dividiendo los gastos por el ahorro mensual. La versión actual conserva la URL, H1 y redirect legado. Admite hasta tres ofertas con plazo, tasa, seguros, monto adicional y gastos independientes. Se retiraron las tarjetas obsoletas de la interfaz. Se conservó el cálculo exportado legado para sus consumidores existentes y se mantiene el historial local. Un registro de refinanciamiento anterior sigue visible, pero carece de los parámetros para reproducir los resultados nuevos. Compartir abre el flujo existente con un enlace al simulador, sin publicar las cifras de la comparación. Se corrigió el servicio compartido para registrar el éxito de Web Share cuando el navegador resuelve sin objeto de resultado.

**Motor financiero.** La nueva interfaz usa `src/utils/refinanceComparison.ts`, con la cuota francesa estable y la tabla compartidas en `src/utils/amortization.ts`. El crédito actual puede estimarse o usar un dividendo informado coherente con los parámetros, con ajuste acotado de la última cuota por redondeo. Los gastos tienen una sola modalidad. El principal nuevo suma el saldo pendiente, los gastos financiados y el dinero adicional recibido. El costo comparable suma cuota financiera, seguros y gastos al contado, y resta el dinero adicional recibido. El ahorro neto resta ese costo del costo actual. Los resultados se calculan en la moneda contractual, sin descuento a valor presente. Las equivalencias en CLP usan una UF fechada, que también puede ingresarse de forma manual si se convierten los gastos desde CLP.

Para recuperación se registran los gastos al contado y financiados al inicio. En los meses posteriores se comparan las cuotas y seguros efectivos de ambos créditos, descontando del pago nuevo la amortización de esos gastos financiados y la del dinero adicional para que su capital no se cuente dos veces. Se mantienen los intereses de todo el nuevo capital. La recuperación ocurre cuando el saldo acumulado se mantiene en cero o positivo hasta el término de ambos créditos. El flujo puede cruzar cero antes y volver a ser negativo. Esa recuperación transitoria no se anuncia como definitiva.

**Referencia independiente.** Con 2.700 UF, 5,07% anual y 320 meses, la cuota actual es 15,4043039453 UF, el interés pendiente es 2.229,3772624985 UF y el costo restante es 4.929,3772624985 UF. Las tres ofertas usan 3,99% anual, seguros en cero y $1.500.000 de gastos al contado (36,9458128079 UF con $40.600/UF). Se evaluó la fórmula de anualidad y se restó el principal a la suma de cuotas para calcular intereses. Los valores se contrastaron en Jest con ocho decimales y en el navegador con el redondeo de pantalla.

- A, 320 meses. Dividendo 13,7204000153 UF, intereses 1.690,5280048974 UF, costo comparable 4.427,4738177053 UF, ahorro 501,9034447932 UF (unos $20.377.280) y recuperación en el mes 22.
- B, 300 meses. Dividendo 14,2366907468 UF, intereses 1.571,0072240464 UF, costo comparable 4.307,9530368543 UF, ahorro 621,4242256442 UF (unos $25.229.824) y recuperación en el mes 32.
- C, 360 meses. Dividendo 12,8746519965 UF, intereses 1.934,8747187463 UF, costo comparable 4.671,8205315542 UF, ahorro 257,5567309443 UF (unos $10.456.803) y recuperación en el mes 15. Es la cuota menor y el menor ahorro de las tres. Una prueba con 600 meses demuestra cuota menor, ahorro total negativo y ausencia de recuperación definitiva.

**SEO.** La única URL indexable continúa siendo `https://mealcanza.cl/vivienda/refinanciar` y conserva el título «Refinanciar crédito hipotecario en Chile | Me Alcanza». H1 «Refinanciar un crédito hipotecario». Se actualizó la descripción, manteniendo el canonical, la entrada en sitemap, la guía y las FAQ visibles con JSON-LD `WebApplication`, `BreadcrumbList` y `FAQPage`. Entradas por el catálogo de Vivienda, el pie compartido, el simulador hipotecario y prepago. Salidas relevantes a prepago, crédito y guías de UF y refinanciamiento.

**Analytics.** Se mantienen `page_view`, `calculator_started`, `calculator_completed`, `related_calculator_opened` y `result_shared`. Se incorporan `scenario_compared` y `amortization_viewed` con `calculator_type=refinance` y `scenario=current|offer_1|offer_2|offer_3`. El inicio ocurre en la primera interacción, la finalización al calcular un resultado válido distinto de los últimos valores normalizados. El escenario se mide al cambiar selección y la tabla al abrirse. Los enlaces envían origen y destino categóricos. Compartir añade el método y se emite ante éxito. No se envían montos, plazos, tasas, valores UF ni datos personales. El evento clave `calculator_completed` sigue pendiente de verificación en la propiedad real. Usar un build limpio con el identificador de producción: Metro puede reutilizar variables públicas de una exportación previa con un ID de prueba.

**Fuentes oficiales consultadas el 28 de noviembre de 2026.** En portabilidad, el certificado debe incluir el saldo de liquidación y la comisión aplicable, cuando corresponda. La modalidad con subrogación puede cambiar el tratamiento de la garantía y de los gastos. El simulador toma los valores informados por la persona y evita asumir un costo obligatorio o una tasa comercial. Confirmar instrumento, certificado, intereses devengados, comisión, vigencia de la oferta, seguros y gastos con las instituciones. [Ley 21.236](https://www.bcn.cl/leychile/navegar?idLey=21236) · [Ley 18.010](https://www.bcn.cl/leychile/navegar?idNorma=29438) · [CMF, gastos hipotecarios](https://www.cmfchile.cl/portal/principal/623/w4-article-49522.html) · [CMF, proceso de portabilidad](https://www.cmfchile.cl/educa/621/w3-article-29948.html)

**Validación y captura.** Jest cubre los casos A/B/C, costos mixtos, seguros, capital adicional, tasa cero, igual y superior, costo excesivo, extensión negativa, redondeo y entradas inválidas. Edge comprobó las tres ofertas, edición y retiro, UF caída y reintento con respuestas simuladas, y el simulador de prepago. Las capturas de formulario, resultados, ofertas y amortización están en `.expo/refinance-audit/`. Se verificaron también Enter y el modo CLP. Pasaron TypeScript, Jest (81 pruebas, 17 suites), el build de producción (21 HTML), SEO (14 rutas, 0 avisos), lint (0 errores, 101 advertencias) y `git diff --check`. La cola local de GA confirmó los siete eventos, incluido compartir con Web Share simulado y una sola finalización al reingresar el mismo saldo con otro formato. También se abrieron las rutas de las otras tres calculadoras sin errores de navegador. El parche aislado en `.expo/refinance-audit/fase-2.patch` pasó `git apply --check` contra la fase 1 del repositorio original.

## Implementación de la fase 3 · 28 de noviembre de 2026

**Base e integración.** La fase 3 está en `/home/johann/repos/mealcanza-fase-2`, rama local `codex/refinanciamiento-fase-2`, junto a las fases 1 y 2. Se verificaron los dos árboles, el parche de fase 2 con `git apply --check`, los cambios versionados de fase 1 con comparación binaria y los archivos nuevos con SHA-256. Se guardó la base de las primeras dos fases en `.git/phase-1-2-baseline.patch`. El repositorio original se usó para lecturas y validación, y quedó con la fase 1 como estaba. Las tres fases permanecen locales, sin commit, push, merge ni despliegue.

Para integrar sobre el original que conserva la fase 1:

```bash
cd /home/johann/repos/mealcanza
git status --short --branch
patch=/home/johann/repos/mealcanza-fase-2/.expo/property-yield-audit/fases-2-y-3-sobre-fase-1.patch
git apply --check "$patch"
git apply "$patch"
git diff --check
npm run typecheck
npm test -- --runInBand
npm run build:production
npm run seo:check
npm run lint
```

Ejecutar la aplicación solo después de revisar los cambios locales y de que `--check` termine correctamente. El parche combinado incorpora las fases 2 y 3 sobre la fase 1. La misma carpeta contiene `fase-3.patch` para revisar exclusivamente la tercera fase. Si el estado original cambia y el chequeo falla, comparar los archivos compartidos antes de aplicar. Después de revisar el diff conjunto, seguir el flujo habitual de Git y publicación.

### Alcance y métodos

- Ruta nueva `/vivienda/rentabilidad-inmobiliaria`. Compra hipotecaria, compra al contado y propiedad existente. Costos adicionales y escenarios editables quedan en opciones avanzadas. Reutiliza componentes, conversión UF/CLP, servicio de UF y el motor de cuotas y pagos de fases 1 y 2.
- Inversión inicial total = precio de compra + costos pagados de compra y habilitación. Para una compra nueva el efectivo aportado resta el financiamiento. En una propiedad existente se usa el capital efectivamente aportado indicado por el usuario. El saldo actual no permite reconstruir el capital histórico. Rentabilidades operativas usan el valor actual indicado o, si falta, el precio de compra como referencia.
- Ingreso bruto anual = (arriendo + otros ingresos recurrentes) × 12. El ingreso efectivo aplica la ocupación a ambos conceptos. Se excluye la garantía de arriendo. El ingreso operativo neto (NOI) resta gastos del propietario al ingreso efectivo. Se excluyen gastos a cargo del arrendatario y se puede marcar un seguro operativo como ya incluido en el financiamiento.
- Flujo anual = NOI − cuotas financieras pagadas − seguros hipotecarios durante meses activos. El flujo mensual se presenta como promedio. Cash-on-cash = flujo anual / efectivo aportado, cuando el aporte es positivo y se conoce. Arriendo de equilibrio = gastos y servicio de deuda divididos por meses ocupados equivalentes, menos otros ingresos mensuales. Vacancia total no tiene solución de arriendo. Recuperación simple = efectivo aportado / flujo anual del primer año cuando ambos son positivos. No se descuenta al presente.
- Patrimonio = valor comercial − saldo y deuda/valor = saldo / valor comercial. La amortización es reducción del principal. Cuando se conoce el plazo, las cuotas y los seguros hipotecarios cesan al quedar pagado el crédito. Para deuda de una propiedad existente con dividendo pero sin tasa ni plazo, se puede comparar el flujo suponiendo que el dividendo informado continúa. La amortización, saldo y patrimonio proyectados quedan indeterminados y se distinguen del patrimonio actual.
- Proyecciones a 5, 10, 15, 20 o 30 años. El arriendo y los gastos del primer año usan los valores indicados. Las variaciones compuestas se aplican a partir del segundo año. El valor inmobiliario y la UF estimada corresponden a fin de año. Las cifras se proyectan primero en la moneda elegida. El flujo nominal en CLP convierte cada año con su UF estimada antes de acumular. Las tasas de crecimiento en UF se interpretan en UF. Se permite plusvalía cero o negativa.
- Base, conservador y optimista permiten editar arriendo, vacancia, mantención y variación del valor. Los valores por defecto son supuestos de comparación visibles. VAN, TIR y venta con liquidación de deuda quedan como ampliación por requerir costos de salida y supuestos de tributación y descuento propios.

### Validación independiente

- A, compra de 3.000 UF con pie de 20%, 3,99% anual, 300 meses y UF hipotética de $40.600. Inversión total $123.300.000 y efectivo $25.860.000. Dividendo $513.786,35. Ingreso bruto $6.000.000, efectivo $5.700.000, gastos $360.000 y NOI $5.340.000. Bruta 4,9261%, neta 4,3842%, flujo −$68.786,35 mensual y −$825.436,21 anual, cash-on-cash −3,1919%. Arriendo de equilibrio $572.406,68, capital amortizado año 1 $2.319.696,56, patrimonio 600 UF y deuda/valor 80%. Sin recuperación con el flujo inicial.
- B, propiedad existente por 2.960 UF originalmente, valor 3.200 UF y saldo 2.700 UF. Para mezclar las magnitudes se usa la misma UF hipotética de $40.600. Bruto $5.400.000, efectivo $5.130.000, gastos $300.000 y NOI $4.830.000. Bruta 4,1564%, neta 3,7177%, flujo −$107.500 mensual y −$1.290.000 anual. Arriendo de equilibrio $563.157,89 y patrimonio actual 500 UF ($20.300.000), con deuda/valor 84,375%. No se estima amortización sin datos de tasa y plazo ni cash-on-cash sin aporte histórico.
- C, compra al contado de $100.000.000. Bruto $6.000.000, efectivo $5.700.000, gastos $600.000 y NOI $5.100.000. Bruta 6%, neta 5,1%, flujo de $425.000 mensual y $5.100.000 anual, cash-on-cash 5,1%. Arriendo de equilibrio $52.631,58 y recuperación simple en 19,61 años si el flujo se mantiene. Sin deuda.
- Los importes se calcularon independientemente por anualidad, saldo cerrado y flujos de operación. Las pruebas cubren además vacancia total, arriendo cero, caída del valor, gastos mayores a ingresos, tasa cero, deuda pagada, datos inválidos, exclusión de gastos del arrendatario y seguros duplicados declarados, ausencia de UF y proyección posterior al pago.

### SEO, privacidad y fuentes

La página tiene canonical `https://mealcanza.cl/vivienda/rentabilidad-inmobiliaria`, H1 único «Calculadora de rentabilidad inmobiliaria», título «Calculadora de rentabilidad inmobiliaria | Me Alcanza», descripción propia, sitemap, ejemplo y FAQ visibles, y JSON-LD de aplicación, breadcrumbs y FAQ. Es accesible desde Inicio, Vivienda, el pie compartido y el contenido del simulador hipotecario. Enlaza a crédito, prepago, refinanciamiento y la guía de UF.

El cálculo nuevo vive en memoria y no ofrece una acción de compartir. Prepago tampoco comparte resultados. Refinanciamiento comparte el enlace al simulador cuando la persona lo decide. Capacidad de pago comparte texto genérico. Los mensajes existentes de Hipotecario y Renta necesaria pueden incluir valores de simulación cuando el usuario pulsa compartir (propiedad y dividendo, o renta estimada), mediante Web Share o el diálogo del sistema. Esas cifras no forman parte de Analytics. El código legado de compartir refinanciamiento con monto no lo invoca la pantalla actual. La fase 3 no cambia el contenido de los mensajes anteriores.

Analytics agrega `projection_viewed` y reutiliza `page_view`, `calculator_started`, `calculator_completed`, `scenario_compared` y `related_calculator_opened`. Usa `calculator_type=real_estate_investment` y, cuando corresponde, `scenario=base|conservative|optimistic`. El inicio se registra al interactuar, la finalización al calcular, la comparación al cambiar selección y la proyección al abrirse. Reenviar un conjunto de supuestos equivalentes no duplica la última finalización. Los enlaces registran origen y destino categóricos. Nunca se envían tasas, montos, direcciones ni datos personales.

La herramienta estima antes del impuesto a la renta e incorpora las contribuciones ingresadas. No aplica automáticamente DFL2 ni exenciones. El SII distingue la situación del contribuyente y del inmueble para los ingresos de arriendo y publica las contribuciones según avalúo y condiciones aplicables. La CMF describe costos de tasación, notaría, Conservador y estudio de títulos para mutuos. La UF se reajusta según el IPC. Fuentes consultadas el 28 de noviembre de 2026. [SII, guía de renta](https://www.sii.cl/servicios_online/renta/guia_practica_renta_2026.pdf) · [SII, impuesto territorial](https://www.sii.cl/destacados/impuesto_territorial/) · [CMF, gastos del mutuo](https://www.cmfchile.cl/educa/621/w3-article-927.html) · [Banco Central, metodología de la UF](https://si3.bcentral.cl/estadisticas/Principal1/Metodologias/EMF/UF.pdf).

**Pendientes de producción.** Confirmar la recepción de `calculator_completed` en la propiedad real de GA4, probar hidratación de Inicio con red real y comprobar HTTP, canonical y sitemap tras publicar. Para una evaluación real, confirmar gastos, seguros, avalúo comercial y situación tributaria.

**Lint y validación técnica.** Se comparó la salida JSON de ESLint por archivo, regla y mensaje entre el commit base reproducido, la fase 1, la fase 2 y el conjunto final. Los totales fueron 99, 103, 101 y 99 advertencias, respectivamente, con cero errores en la medición final. El conjunto conserva 92 avisos del commit base, elimina 7 y contiene 7 introducidos por las fases 1 y 2. La fase 3 no añade avisos y elimina dos respecto de fase 2. La comparación incluye archivos que ESLint encuentra en cada checkout; el `expo-env.d.ts` generado explica una de las diferencias intermedias. Pasaron TypeScript y 93 pruebas en 18 suites, junto con el build (22 páginas HTML) y el chequeo SEO (15 rutas indexables, cero avisos). En Edge se validaron los casos A/B/C, Enter, navegación desde Vivienda, escenarios, proyección CLP, fallo y reintento de UF, prepago y refinanciamiento, y la carga de las otras tres calculadoras. Las ocho capturas están en `.expo/property-yield-audit/`. Los seis eventos de la fase 3 se verificaron en la cola local con red de GA bloqueada, incluida una sola finalización al reescribir el precio en formato equivalente.

## Integración final y preparación de publicación · 28 de noviembre de 2026

### Estado y respaldo

Las tres fases aprobadas están integradas localmente en `/home/johann/repos/mealcanza`, rama `feature/seo1`, sobre `abfab1b`. El parche combinado pasó `git apply --check` y se aplicó después de verificar el diff y los archivos nuevos de fase 1. Se compararon las listas de archivos incorporados con la copia aislada `/home/johann/repos/mealcanza-fase-2`. Antes de aplicar se guardaron el HEAD, el estado de Git, el diff staged, el diff unstaged y un tar de los archivos sin seguimiento, junto con sumas SHA-256, en `.git/pre-publicacion-20261128.Dx2XV4/`. La recuperación se ensayó en un directorio temporal sobre el commit indicado en `head.txt`. Este respaldo está fuera del árbol que se publica.

Las capturas, parches, pruebas de navegador y archivos temporales quedaron fuera de los cambios de publicación. `dist/` y `.expo/` son generados e ignorados. La infraestructura, el archivo `amplify.yml` y las dependencias no se modificaron.

### Rama, pipeline y configuración

- Destino del PR: `main`. Es la rama por defecto remota y recibió los PR SEO anteriores. Se verificó que `origin/main` en `2f45776` contiene `abfab1b` y tenía el mismo árbol que la base local. Antes de fusionar, confirmar en la consola de Amplify **Hosting → Custom domains** qué rama está asociada a `mealcanza.cl`. El vínculo de dominio a rama no pudo confirmarse desde los repositorios o el DNS público.
- Pipeline existente: AWS Amplify Hosting. `.nvmrc` indica Node 20. `amplify.yml` ejecuta `npm ci`, configura las URLs y ejecuta `npm run build:production`. Se generan robots y sitemap, se exporta HTML estático, se ejecuta `seo:check` y se publica `dist/`. Mantener las reglas de redirección canónica y 301 legadas existentes.
- Revisar en Amplify la configuración de la rama de producción. `SITE_URL=https://mealcanza.cl` y `EXPO_PUBLIC_SITE_URL=https://mealcanza.cl`. `EXPO_PUBLIC_GA_MEASUREMENT_ID` debe coincidir con el flujo web de producción (la configuración del repositorio documenta `G-FT4PQW3ZYW`). `EXPO_PUBLIC_GOOGLE_SITE_VERIFICATION` solo si se usa la verificación por meta. Mantener `EXPO_PUBLIC_GA_ALLOW_LOCALHOST` y `EXPO_PUBLIC_GA_DEBUG` sin establecer en producción. La UF consulta mindicador.cl y no requiere clave.
- Anotar el SHA y el ID del último despliegue exitoso antes de fusionar. Confirmar que la compilación de publicación arranca con caché de Metro limpia y que el bundle no contiene identificadores de prueba.

### Publicación mediante Git, después de autorización

1. Revisar `git status --short --branch -uall` y el diff. Si cambió la rama remota, confirmar primero que las comprobaciones siguen vigentes.
2. En el original, preparar solo los cambios revisados. Los comandos siguientes se dejan para ejecución humana después de autorizar commit y push.

```bash
cd /home/johann/repos/mealcanza
git diff --check
git add -A -- src ANALYTICS_PRIVACY.md docs/roadmap-calculadoras-inmobiliarias.md public/sitemap.xml scripts/check-seo.mjs scripts/seo.config.mjs
git diff --cached --check
git diff --cached --stat
git commit -m "feat(vivienda): integrar prepago, refinanciamiento y rentabilidad inmobiliaria"
git push origin HEAD:refs/heads/release/calculadoras-inmobiliarias
```

3. Abrir un PR de `release/calculadoras-inmobiliarias` a `main`, revisar los archivos staged y fusionar según el flujo habitual tras confirmar la asociación de dominio. Si Amplify tiene despliegue automático para la rama conectada, vigilar el job asociado al SHA de la fusión. Si está desactivado, lanzar el build de ese SHA en Amplify tras autorizarlo. Confirmar que los pasos de build y publish quedan en estado exitoso.
4. Si falla la publicación o aparece una regresión, abrir el último job exitoso de la rama de producción y usar **Redeploy this version** con la configuración previamente verificada, si está disponible. Para alinear el repositorio, preparar un PR de reversión del commit de publicación (o del merge con el padre de `main`) y dejar que el pipeline vuelva a publicar. Verificar Inicio, las rutas que existían antes y sitemap tras la reversión. [AWS, ramas en Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/multi-environments.html) · [AWS, volver a desplegar una versión](https://docs.aws.amazon.com/amplify/latest/userguide/custom-build-instance.html)

### Checklist posterior al despliegue

- [ ] Obtener HTTP 200 directo para `/vivienda/prepago-hipotecario`, `/vivienda/refinanciar` y `/vivienda/rentabilidad-inmobiliaria`. Confirmar que cada HTML usa canonical HTTPS exacto. Verificar `/sitemap.xml` contiene las tres URLs y `/robots.txt` apunta al sitemap.
- [ ] En una ventana limpia con red real y caché deshabilitada, revisar consola al abrir Inicio, Vivienda y las tres herramientas. Probar una simulación por herramienta en escritorio y móvil. Confirmar que no se ven errores de React, hidratación o recursos.
- [ ] En Inicio e Hipotecario, comprobar que la solicitud de UF devuelve 200 y que el valor y fecha concuerdan con el proveedor. En Prepago o Rentabilidad, solicitar la equivalencia. Comprobar que una caída presenta la alternativa referencial sin hacerla pasar por un dato fechado.
- [ ] En la propiedad GA4 correcta, usar DebugView (con Tag Assistant si corresponde) o Tiempo real. Hacer una simulación ficticia por herramienta y confirmar un `calculator_completed` con `calculator_type=prepayment`, `refinance` y `real_estate_investment`. Revisar los parámetros y confirmar que no se reciben montos, tasas ni datos personales.
- [ ] En GA4, **Administrar → Visualización de datos → Eventos**, marcar `calculator_completed` como evento clave. Si falta, usar el nombre exacto cuando se habilite. En **Definiciones personalizadas**, comprobar si ya existe `calculator_type`. Si no existe, crear «Tipo de calculadora», alcance **Evento**, parámetro `calculator_type`. Comprobar la segmentación cuando se procese la dimensión. [GA4, eventos clave](https://support.google.com/analytics/answer/13128484?hl=es) · [GA4, parámetros y dimensiones](https://support.google.com/analytics/answer/12229021?hl=es)
- [ ] En Search Console, validar la propiedad del dominio. Revisar el sitemap y enviarlo si hace falta. Inspeccionar las tres URLs canónicas, ejecutar **Probar URL publicada**, revisar fetch e indexabilidad y pulsar **Solicitar indexación** si procede. [Search Console, inspección de URLs](https://support.google.com/webmasters/answer/9012289?hl=es)

### Resultado de la revisión desde el original

- Se corrigieron las siete advertencias introducidas por las fases anteriores. ESLint terminó con cero errores, 92 advertencias preexistentes del código y una de formato en `expo-env.d.ts`, archivo local generado e ignorado. Se mantuvo el resto del código fuera de esa limpieza.
- Rentabilidad explicita el denominador de la rentabilidad bruta y neta (precio de compra o valor comercial informado), el aporte en efectivo para cash-on-cash y recuperación, y la composición de la inversión inicial. Las fórmulas aprobadas se conservaron.
- En Inicio, la actualización de UF se aplica como transición después de obtener el dato. Inicio e Hipotecario solo muestran una fecha de publicación cuando existe una fecha del proveedor. El respaldo se etiqueta como referencial y sin fecha de publicación verificada. El banner hipotecario conserva la advertencia de respaldo. No cambió el valor de respaldo ni la fórmula financiera.
- Desde el original pasaron `npm run typecheck`, `npm test -- --runInBand` (93 pruebas, 18 suites), `npm run build:production`, `npm run seo:check`, `npm run lint` y `git diff --check`. El build produjo 22 HTML. Se verificaron canonical y H1 de las 15 rutas del sitemap, 261 enlaces internos y enlaces a las seis herramientas desde Inicio y Vivienda. El bundle se validó con el ID documentado de GA4, sin identificadores de prueba.
- En Edge se completó una simulación de cada calculadora a 1440 y 390 px. En Inicio se verificaron seis recargas con red real y sin errores de hidratación. Mindicador respondió HTTP 200 con UF de $41.426,11 para el 28 de noviembre de 2026. Se comprobó la consulta en Prepago. Con la API bloqueada, Inicio e Hipotecario mostraron el respaldo sin fecha de publicación y no hubo errores al hidratar.
- En una sesión aislada se reprodujo el hostname de producción localmente y se bloqueó Google Analytics en red. Las seis finalizaciones usaron solo `calculator_type` y, donde corresponde, `result_status`. Antes de pulsar compartir no hubo llamadas a Web Share. Después de una acción explícita, Hipotecario, Capacidad de pago, Renta necesaria y Refinanciamiento emitieron el evento de compartir con el tipo y el método. Los montos de las funciones históricas de compartir quedan en el mensaje elegido por el usuario y no pasan a GA4.
- Pendientes externos: confirmar la asociación de dominio a rama en Amplify, verificar IPv4/IPv6 y navegador desde el sitio publicado, validar la propiedad GA4 y solicitar indexación. La hidratación de Inicio ya se comprobó con red real sobre el build local y se debe repetir en la publicación.
