# hogui.app

Sitio web de Hogui, servicios para el hogar en Quito.

- Hogares: https://hogui.app
- Profesionales: https://hogui.app/profesionales

- `public/` tiene todo lo que se publica: `index.html` (hogares), `profesionales.html` (profesionales), privacidad, términos y archivos de apoyo.
- `wrangler.jsonc` le dice a Cloudflare que publique la carpeta `public/` en el Worker `hogui`.
- Cada cambio que llega a la rama `main` se publica solo en https://hogui.app.

## Cambios frecuentes

- **Número de WhatsApp:** en el `<script>` al final de `public/index.html` y `public/profesionales.html`, la línea `const WHATSAPP = '593984308049';`.
- **Precios:** sección `#precios` de `public/index.html` y tabla de `#ganancias` en `public/profesionales.html`.
- **Logo:** `public/assets/hogui-logo.svg` (versión clara: `hogui-logo-claro.svg`; ícono: `hogui-icono.svg`).

## Aplicación (MVP)

- `public/reservar.html`: reserva en 4 pasos (detalles, cuenta con código al correo, datos, confirmación).
- `public/cuenta.html`: reservas del hogar, pago con comprobante, perfil de la profesional y llegada.
- `public/pro.html`: portal de profesionales (postulación, ganancias, servicios asignados).
- `public/admin.html`: panel de Hogui (pagos, asignación, profesionales, reportes, datos de pago).
- `public/assets/config.js`: URL y clave pública de Supabase, precios, sectores y horarios.
- `supabase/schema.sql`: base de datos, seguridad por filas y funciones.
- `supabase/functions/notify`: correos automáticos (usa los secretos SMTP_USER y SMTP_PASS).
