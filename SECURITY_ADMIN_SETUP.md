# Seguridad, verificación y administración de Linkea

## Variables nuevas en Render (backend)

- `RESEND_API_KEY`: API key de Resend para enviar correos de verificación y recuperación.
- `EMAIL_FROM`: remitente verificado en Resend, por ejemplo `Linkea <no-reply@tudominio.com>`.
- `ADMIN_EMAILS`: lista separada por comas con los correos que pueden entrar al panel de administración.

`FRONTEND_URL` debe contener la URL pública del frontend. El primer origen se utiliza para construir los enlaces de verificación y recuperación.

## Base de datos

La migración `20261203100000_security_verification_analytics_admin` agrega los campos y tablas para:
- Verificación de email y restablecimiento seguro de contraseña.
- Estado y solicitudes de verificación institucional.
- Registro de visitas a perfiles.
- Denuncias y moderación de cuentas.

Render debe ejecutar `npx prisma migrate deploy` durante el deploy del backend (o ejecutar ese comando manualmente desde el shell del servicio antes de probar la nueva versión). No habilites el nuevo frontend antes de que la migración termine.

La migración marca como verificados los usuarios existentes para evitar bloquear cuentas antiguas. Las cuentas creadas después de desplegar la migración deberán verificar el correo antes de iniciar sesión.

## Muestras vocales

El portfolio admite audio MP3, M4A, WAV, OGG y audio WEBM, además de imágenes y videos. En Supabase Storage, agregá esos MIME types a la lista permitida del bucket `linkea-avatars`:
- `audio/mpeg`
- `audio/mp4`
- `audio/wav`
- `audio/x-wav`
- `audio/ogg`
- `audio/webm`

El límite de subida sigue siendo 50 MB por archivo. El portfolio limita a cinco muestras de audio por cuenta.

## Panel administrativo

El acceso no se controla desde un campo editable por usuarios: se compara el email autenticado contra `ADMIN_EMAILS` en el backend. El frontend solo muestra el acceso cuando el backend devuelve `isAdmin: true`.

## Importante

- Configurá y probá el envío de correo en Resend antes de anunciar el registro público.
- Verificá que el dominio remitente esté validado por Resend.
- Las solicitudes institucionales quedan en estado pendiente hasta que un administrador las apruebe o rechace.
- Las estadísticas de visitas empiezan a contar desde el deploy de esta versión; no hay visitas históricas para recuperar.
