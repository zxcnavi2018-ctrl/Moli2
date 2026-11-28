# 🎨 Canva en Molí

Botón **«Conectar con Canva»** en la proyección del docente (junto al «+» de la presentación).
Flujo: ventana de login de Canva → cuadrícula de sus presentaciones → pantalla completa, diapositiva por diapositiva.

- `canva.js` (raíz): el panel, la cuadrícula y el visor. Prueba sin Canva: abre Molí con `?canvamock=1`.
- `canva/worker/`: Cloudflare Worker (OAuth 2.0 + PKCE). **El client secret vive solo aquí.**
- Cada docente se identifica con su login de Molí (token de Firebase, verificado en el Worker); sus tokens de Canva se guardan **cifrados** (AES-GCM) en KV bajo su uid. Un docente nunca ve los diseños de otro.

> ⚠️ Canva no documenta mostrar una presentación dentro de otra web. Cada diapositiva se **exporta a JPG** y Molí las muestra:
> las **animaciones, transiciones y videos de Canva no se reproducen**.

## Lo que debes hacer tú
1. **Developer Portal de Canva** (https://www.canva.com/developers/) → crear app «Canva for your platform», tipo **Anyone on Canva** (no se puede cambiar después).
2. Scopes: `design:meta:read` y `design:content:read` (solo esos).
3. Redirect URL: la del Worker, `https://moli-canva.TU-USUARIO.workers.dev/canva/callback` (igual a `REDIRECT_URI` en `wrangler.toml`). Para probar en local puedes añadir una de localhost y **quitarla antes de enviar a revisión**.
4. Copiar el **Client ID** y generar el **Client secret** (no se vuelve a mostrar; no lo pegues en chats ni en el código).

## Desplegar el Worker
```bash
cd canva/worker
npx wrangler kv namespace create CANVA_KV        # pega el id en wrangler.toml
# edita wrangler.toml: CANVA_CLIENT_ID, REDIRECT_URI, ALLOWED_ORIGINS y APP_ORIGIN (dominio de Molí)
npx wrangler secret put CANVA_CLIENT_SECRET
openssl rand -base64 32 | npx wrangler secret put TOKEN_KEY
npx wrangler deploy
```
Luego, en `index.html`, antes de cargar `canva.js`, define la dirección del Worker:
`<script>window.CANVA_API = 'https://moli-canva.TU-USUARIO.workers.dev';</script>`

## Límites de Canva (por docente, según su documentación)
Listar diseños: 100/min · crear exportación: 20/min · consultar exportación: 120/min. Miniaturas: URL válida 15 min. Descargas de exportación: 24 h.

## Pendiente / a validar
- Si, con la integración en borrador, entra cualquier cuenta de Canva o solo tu equipo: **no figura en la documentación**; probar con una segunda cuenta.
- La revisión de Canva para hacerla pública no tiene plazo publicado. Un colegio como único usuario podría ser rechazado («apto para todos los usuarios de Canva»).
- Renovación del token: cada refresh token se usa una sola vez. Con KV (eventualmente consistente), dos renovaciones simultáneas del mismo docente podrían invalidarlo; en ese caso se pide volver a conectar. Para evitarlo del todo, mover el guardado a un Durable Object.
