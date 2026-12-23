// Sección "Una pausa": elige escena, guía la respiración, pausa y cuida el rendimiento.
// Nada de esto se descarga hasta que la visita se acerca a la sección.
const seccion = document.querySelector('.pausa');
const lienzo = seccion.querySelector('canvas');
const fase = seccion.querySelector('.fase');
const bRespirar = seccion.querySelector('#respirar');
const bPausar = seccion.querySelector('#pausar');
const opciones = [...seccion.querySelectorAll('[data-escena]')];
const INHALA = 4, EXHALA = 6; // segundos

const e = { t: 0, br: 0.3, x: 0.5, y: 0.5, dx: 0, dy: 0, dentro: false, toque: false, resp: false, asp: 1, movil: matchMedia('(pointer: coarse)').matches };
const escenas = {};
let g, actual, visible = false, cuadroId = 0, anterior = 0, inicio = 0;
let pausa = matchMedia('(prefers-reduced-motion: reduce)').matches;
let escala = 1, medidos = 0, lentos = 0;

function medir() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !h) return;
  const tope = e.movil ? 1.1e6 : 2.1e6, k = dpr * escala * Math.min(1, Math.sqrt(tope / (w * h * dpr * dpr)));
  lienzo.width = Math.max(2, Math.round(w * k));
  lienzo.height = Math.max(2, Math.round(h * k));
  e.asp = w / h;
  if (actual) escenas[actual].medir(e);
}

// Si el equipo no alcanza, baja la resolución antes de perder fluidez
function vigilar(ms) {
  if (ms > 200 || ++medidos < 20) return;
  if (ms > 24) lentos++;
  if (medidos < 60) return;
  if (lentos > 24 && escala > 0.5) { escala *= 0.8; medir(); }
  medidos = lentos = 0;
}

function cuadro(ahora) {
  cuadroId = 0;
  if (!visible || !actual) return;
  const escena = escenas[actual];
  if (escena.listo && !escena.listo()) { escena.preparar(e, 2); return seguir(); }
  const ms = anterior ? ahora - anterior : 16, dt = Math.min(ms / 1000, 1 / 30);
  anterior = ahora;
  if (!pausa) vigilar(ms);
  let meta = 0.34 + 0.08 * Math.sin(e.t * 0.5);
  if (e.resp) {
    const s = ((ahora - inicio) / 1000) % (INHALA + EXHALA), dentro = s < INHALA, k = dentro ? s / INHALA : 1 - (s - INHALA) / EXHALA;
    meta = k * k * (3 - 2 * k);
    const texto = dentro ? 'Inhala' : 'Exhala';
    if (fase.textContent !== texto) fase.textContent = texto;
  }
  e.br += (meta - e.br) * Math.min(1, dt * 5);
  e.t += dt;
  escena.cuadro(e, dt);
  e.dx = e.dy = 0;
  seccion.classList.add('viva');
  if (!pausa) seguir();
}
function seguir() { cuadroId ||= requestAnimationFrame(cuadro); }

function respirar(si) {
  e.resp = si;
  inicio = performance.now();
  bRespirar.textContent = si ? 'Terminar' : 'Respirar';
  if (!si) fase.textContent = '';
  if (si && pausa) pausar(false);
}
function pausar(si) {
  pausa = si;
  if (si && e.resp) respirar(false);
  bPausar.textContent = si ? 'Dar movimiento' : 'Pausar';
  anterior = 0;
  seguir();
}

async function elegir(nombre) {
  for (const b of opciones) b.setAttribute('aria-pressed', String(b.dataset.escena === nombre));
  seccion.dataset.escena = nombre;
  seccion.classList.remove('viva');
  if (!g) return;
  if (!escenas[nombre]) {
    const modulo = await import(`./${nombre}.js`);
    escenas[nombre] ??= modulo[nombre](g);
    escenas[nombre].medir(e);
    for (let i = 0; i < (escenas[nombre].previo ?? 0); i++) escenas[nombre].simular(e, 1 / 30);
  }
  if (seccion.dataset.escena !== nombre) return; // cambió de opinión mientras cargaba
  actual = nombre;
  medir();
  medidos = lentos = anterior = 0;
  seguir();
}

function sinAnimacion() {
  cancelAnimationFrame(cuadroId);
  g = actual = null;
  seccion.classList.remove('viva');
  seccion.classList.add('quieta');
}

async function iniciar() {
  try {
    const { GL } = await import('./gl.js');
    g = new GL(lienzo);
    await elegir(seccion.dataset.escena);
  } catch { return sinAnimacion(); } // sin WebGL2 queda la imagen fija
  new ResizeObserver(() => { medir(); seguir(); }).observe(lienzo);
}

function ubicar(ev) {
  const b = lienzo.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width, y = 1 - (ev.clientY - b.top) / b.height;
  if (e.dentro) { e.dx += x - e.x; e.dy += y - e.y; }
  Object.assign(e, { x, y, dentro: true });
}
lienzo.addEventListener('pointermove', ubicar);
lienzo.addEventListener('pointerdown', (ev) => { e.dentro = false; ubicar(ev); e.toque = true; });
for (const tipo of ['pointerleave', 'pointercancel']) lienzo.addEventListener(tipo, () => { e.dentro = false; });
lienzo.addEventListener('webglcontextlost', sinAnimacion);
bRespirar.addEventListener('click', () => respirar(!e.resp));
bPausar.addEventListener('click', () => pausar(!pausa));
for (const b of opciones) b.addEventListener('click', () => elegir(b.dataset.escena).catch(sinAnimacion));
if (pausa) bPausar.textContent = 'Dar movimiento';

const cerca = new IntersectionObserver(([v]) => { if (v.isIntersecting) { cerca.disconnect(); iniciar(); } }, { rootMargin: '600px' });
cerca.observe(seccion);
new IntersectionObserver((v) => { visible = v.at(-1).isIntersecting; anterior = 0; if (visible) seguir(); }).observe(lienzo);
