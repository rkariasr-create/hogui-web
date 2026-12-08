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
