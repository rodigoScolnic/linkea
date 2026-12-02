# Configuración de Mercado Pago para Linkea

La integración utiliza Suscripciones de Mercado Pago (cobro mensual recurrente). El backend es la única parte que conoce el Access Token y la clave secreta del webhook.

## Variables de entorno en Render (servicio linkea-api)

Configurar estas variables en el servicio backend:

- `API_PUBLIC_URL=https://linkea-api.onrender.com`
- `FRONTEND_URL=https://linkea-web.onrender.com` (conservar cualquier otro origen separado por comas si ya se usa)
- `MERCADOPAGO_ACCESS_TOKEN`: Access Token de prueba para validar la integración inicialmente.
- `MERCADOPAGO_WEBHOOK_SECRET`: clave secreta de firma de notificaciones de la aplicación de Mercado Pago.
- `PREMIUM_PRICE_ARS`: precio mensual en pesos argentinos, como entero sin símbolo ni separadores (por ejemplo, `5000`).

No agregar estas credenciales al frontend, al repositorio ni a variables `VITE_*`.

## Notificaciones

El backend envía esta URL al crear cada suscripción:

`https://linkea-api.onrender.com/api/webhooks/mercadopago`

La notificación se valida con la firma HMAC recibida en los encabezados `x-signature` y `x-request-id`. El servidor consulta luego el recurso directamente en Mercado Pago antes de actualizar el estado local.

## Pruebas antes de producción

1. Crear una aplicación en Mercado Pago Developers y copiar sus credenciales de prueba.
2. Configurar las variables anteriores en Render con credenciales de prueba y un precio de prueba.
3. Esperar a que Render despliegue el backend.
4. Iniciar sesión con una cuenta de talento y contratar Premium desde **Mi plan**.
5. Completar el checkout con las cuentas y medios de prueba indicados por Mercado Pago.
6. Verificar que la suscripción aparezca como activa solamente después de la notificación verificada.
7. Probar también un pago rechazado, la cancelación y una notificación repetida.
8. Recién después de validar todo, reemplazar las credenciales por las de producción y definir el precio comercial definitivo.

La contratación para instituciones está bloqueada temporalmente desde el backend hasta que sus beneficios Premium estén disponibles. No se debe cobrar por herramientas que todavía no están implementadas.

## Comportamiento de acceso

- Un checkout iniciado o pendiente no habilita Premium.
- La confirmación se obtiene consultando la suscripción en Mercado Pago.
- Las notificaciones antiguas de otro checkout del mismo usuario se ignoran.
- La cancelación detiene la renovación y conserva el período ya pagado cuando Mercado Pago informa una fecha vigente.
- Los permisos siguen calculándose en el backend mediante `buildEntitlements`.
