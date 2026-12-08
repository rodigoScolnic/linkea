# Linkea Mobile

Aplicación nativa para Android e iOS construida con Expo + React Native. Comparte la API, autenticación y base de datos de Linkea Web; no modifica el frontend web.

## Requisitos

- Node.js LTS
- Expo Go en el teléfono para pruebas rápidas
- Acceso a la API de Linkea desplegada

## Ejecutar

```bash
cd mobile
npm install
npx expo start
```

Escaneá el QR con Expo Go (Android) o la cámara (iOS).

Por defecto usa `https://linkea-api.onrender.com`. Para apuntar a otra API, creá `.env` dentro de `mobile/`:

```env
EXPO_PUBLIC_API_URL=https://tu-api.example.com
```

La API actual permite peticiones nativas sin cambios de CORS. La app almacena el JWT en AsyncStorage y usa los mismos endpoints que la web.

## Incluido en esta primera versión móvil

- Inicio de sesión y registro de talentos/instituciones
- Recuperación de contraseña y reenvío de verificación
- Inicio con resumen y oportunidades recientes
- Descubrimiento de talentos e instituciones y envío de likes
- Lista de conversaciones, chat y actualización en tiempo real
- Listado de convocatorias y postulación
- Perfil, estado de Premium, notificaciones y cierre de sesión

## Notas de prueba

- Las cuentas nuevas deben verificar el correo antes de iniciar sesión, igual que en la web.
- Las reglas y límites Free/Premium siguen siendo aplicados por el backend.
- El pago Premium abre el checkout de Mercado Pago en el navegador.
- La primera versión no reemplaza la web ni incluye todavía todas las herramientas avanzadas de edición de perfil, portfolio multimedia, administración y filtros detallados.
