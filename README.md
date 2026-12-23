# Sitio de la Psic. Tracy Cárdenas

Página estática en español: HTML, CSS y JavaScript, sin dependencias ni compilación.

Para verla en tu computadora: `python3 -m http.server 8000` y abre `http://localhost:8000`.

- `index.html`: página principal
- `privacidad.html`: aviso de privacidad (borrador)
- `css/estilos.css`: colores, formas y tipografía
- `js/pausa/`: sección de relajación (`pausa.js` controla; `lago.js` y `seda.js` son las escenas; `gl.js` y `fluido.js`, la base WebGL2)
- `img/pausa-*.webp`: imagen fija de cada escena, mientras carga o si no hay WebGL2

## Antes de publicar

- Completar los datos que faltan: `grep -n 'class="falta"' *.html`
- Cambiar cada `<div class="foto">` por `<img class="foto" src="…" alt="…" width="…" height="…">`. El retrato lleva `fetchpriority="high"`; las otras dos fotos, `loading="lazy"`.
- Conectar la agenda de Cal.com en la sección `#agenda`
- Quitar `<meta name="robots" content="noindex">`
