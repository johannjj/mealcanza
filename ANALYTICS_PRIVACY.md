# Analítica y privacidad — ¿Me alcanza?

## Principio

La analítica debe ser **mínima y no invasiva**.

| Plataforma | Implementación |
|------------|----------------|
| Web (producción `mealcanza.cl`) | `GoogleAnalyticsRepository` (GA4) si hay `EXPO_PUBLIC_GA_MEASUREMENT_ID` |
| Android / iOS / Expo Go | `NoopAnalyticsRepository` (sin red) |
| Tests / sin ID | `NoopAnalyticsRepository` |
| Localhost | No envía eventos reales (solo log si `EXPO_PUBLIC_GA_DEBUG=true`) |

## Variables de entorno

```bash
EXPO_PUBLIC_GA_MEASUREMENT_ID=G-FT4PQW3ZYW
EXPO_PUBLIC_GA_DEBUG=true          # opcional: log en consola (dev)
EXPO_PUBLIC_GA_ALLOW_LOCALHOST=true # opcional: permitir envío real desde localhost
```

### AWS Amplify

1. Amplify → aplicación → **Variables de entorno**
2. Agregar `EXPO_PUBLIC_GA_MEASUREMENT_ID` = `G-FT4PQW3ZYW`
3. Nuevo deploy (`amplify.yml` / `build:production`)

El Measurement ID es público (va en el bundle web). No es un secreto.

## Arquitectura

- `src/services/analytics/googleAnalytics.ts` — gtag.js, page_view, events
- `src/repositories/GoogleAnalyticsRepository.ts` — puente al `AnalyticsRepository`
- `src/components/analytics/AnalyticsRouteTracker.tsx` — page views de Expo Router (una sola vez en `_layout`)
- `send_page_view: false` en config GA para evitar duplicados con el tracker

## Eventos permitidos

| Evento | Parámetros |
|--------|------------|
| `page_view` | `page_path`, `page_location`, `page_title` |
| `calculator_started` | `calculator_type` |
| `calculator_completed` | `calculator_type`, `result_status?` |
| `result_shared` | `calculator_type`, `share_method` |
| `related_calculator_opened` | `source_calculator`, `target_calculator` |
| `history_opened` | `calculator_type` |
| `scenario_compared` | `calculator_type`, `scenario` |
| `amortization_viewed` | `calculator_type`, `scenario` |
| `projection_viewed` | `calculator_type`, `scenario` |

`calculator_type`: `mortgage` \| `refinance` \| `affordability` \| `income_required` \| `prepayment` \| `real_estate_investment`

`result_status`: `comfortable` \| `reasonable` \| `tight` \| `risky`  
`share_method`: `native` \| `web`

Prepago utiliza `page_view` para las visitas, `calculator_started` en la primera interacción y `calculator_completed` después de una simulación válida. Marca `calculator_completed` como evento clave en la propiedad GA4. Usa `calculator_type=prepayment` para analizar esta herramienta. Los eventos de detalle admiten solamente `base`, `lower_payment`, `shorter_term` o `payoff` en `scenario`.

En refinanciamiento, `calculator_started` ocurre al interactuar y `calculator_completed` al obtener una simulación válida con valores efectivos distintos de la última. Los eventos de detalle envían `calculator_type=refinance` y `scenario` con uno de `current`, `offer_1`, `offer_2` u `offer_3`. Los enlaces a otras calculadoras usan origen y destino categóricos.

Rentabilidad usa `calculator_type=real_estate_investment`. `scenario_compared` y `projection_viewed` solo añaden `scenario=base|conservative|optimistic`. La apertura se registra cuando se despliega la proyección y la finalización al calcular un conjunto distinto de supuestos normalizados. Los enlaces envían los identificadores de origen y destino. Rentabilidad calcula en memoria y no incorpora historial ni un botón para compartir los resultados.

## Qué NO se envía

- Renta, deudas, valor propiedad, pie, tasa
- Resultados financieros exactos (dividendo, ahorro, índice numérico)
- Nombre, email, teléfono, RUT, comuna
- Identificadores locales / anonymous user id
- Query strings de Expo Router (`__EXPO_ROUTER_key`, etc.)

## Consent Mode (TODO)

No hay banner de cookies todavía. Si más adelante se habilitan publicidad, remarketing o cookies no esenciales, implementar **Google Consent Mode v2** antes de tags de marketing, y actualizar esta política + UI de consentimiento.

## Validación en producción

1. Deploy con la variable en Amplify
2. Abrir https://mealcanza.cl en incógnito
3. GA4 → Informes → Tiempo real → usuario activo
4. Navegar Home → Vivienda → Simular crédito → Aprende (un `page_view` por ruta)
5. Completar simulación → `calculator_completed`
6. Consola del navegador sin errores de Analytics
