// Sección "Una pausa": elige escena, guía la respiración, pausa y cuida el rendimiento.
// Nada de esto se descarga hasta que la visita se acerca a la sección.
const seccion = document.querySelector('.pausa');
const lienzo = seccion.querySelector('canvas');
const fase = seccion.querySelector('.fase');
const bRespirar = seccion.querySelector('#respirar');
const bPausar = seccion.querySelector('#pausar');
const opciones = [...seccion.querySelectorAll('[data-escena]')];
const bEntrar = seccion.querySelector('#entrar');
const bSalir = seccion.querySelector('#salir');
const INHALA = 4, EXHALA = 6; // segundos

const e = { t: 0, br: 0.3, hz: -0.04, trazos: [], dentro: false, resp: false, asp: 1, movil: matchMedia('(pointer: coarse)').matches };
const escenas = {};
let g, actual, visible = false, cuadroId = 0, anterior = 0, inicio = 0;
let pausa = matchMedia('(prefers-reduced-motion: reduce)').matches;
let inmersa = false;
let escala = 1, medidos = 0, lentos = 0;

function medir() {
  const w = lienzo.clientWidth, h = lienzo.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (!w || !h) return;
  const tope = e.movil ? 1.1e6 : 2.1e6, k = dpr * escala * Math.min(1, Math.sqrt(tope / (w * h * dpr * dpr)));
  lienzo.width = Math.max(2, Math.round(w * k));
  lienzo.height = Math.max(2, Math.round(h * k));
  e.asp = w / h;
  e.hz = inmersa && e.asp < 1 ? 0.26 : -0.04; // de pie y a pantalla completa, más agua
  if (actual) escenas[actual].medir(e);
}

// Si el equipo no alcanza, baja la resolución antes de perder fluidez
function vigilar(ms) {
  if (ms > 200 || ++medidos < 20) return;
  if (ms > 24) lentos++;
  if (medidos < 60) return;
  if (lentos > 24 && escala > 0.62) { escala *= 0.8; medir(); }
  medidos = lentos = 0;
}

function cuadro(ahora) {
  cuadroId = 0;
  if (!visible || !actual) return;
  const escena = escenas[actual];
  if (escena.listo && !escena.listo()) { escena.preparar(2); return seguir(); }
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
  juntarTrazos();
  escena.cuadro(e, dt);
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
    const modulo = await import(`./${nombre}.js?v=2`);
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
  if (inmersa) salir();
  cancelAnimationFrame(cuadroId);
  g = actual = null;
  seccion.classList.remove('viva');
  seccion.classList.add('quieta');
}

async function iniciar() {
  try {
    const { GL } = await import('./gl.js?v=2');
    g = new GL(lienzo);
    await elegir(seccion.dataset.escena);
  } catch { return sinAnimacion(); } // sin WebGL2 queda la imagen fija
  // Cambiar el tamaño borra el lienzo: se vuelve a dibujar en ese mismo instante
  new ResizeObserver(() => { medir(); cancelAnimationFrame(cuadroId); cuadro(performance.now()); }).observe(lienzo);
}

// Dedos y cursor. Cada uno guarda por dónde pasó desde el último cuadro
const punteros = new Map();
function punto(ev) {
  const b = lienzo.getBoundingClientRect();
  return [(ev.clientX - b.left) / b.width, 1 - (ev.clientY - b.top) / b.height];
}
// En la página, el dedo sirve para desplazarse; el paisaje lo sigue solo a pantalla completa
const cuenta = (ev) => inmersa || ev.pointerType === 'mouse';
function bajar(ev) {
  if (!cuenta(ev)) return;
  punteros.set(ev.pointerId, { ultimo: punto(ev), camino: [], toque: true });
  if (inmersa) seccion.classList.add('tocando', 'tocada');
  seguir();
}
function mover(ev) {
  if (!cuenta(ev)) return;
  const p = punteros.get(ev.pointerId);
  if (!p) return punteros.set(ev.pointerId, { ultimo: punto(ev), camino: [], toque: false });
  const todos = ev.getCoalescedEvents?.() ?? [];
  for (const x of todos.length ? todos : [ev]) p.camino.push(punto(x));
}
function soltar(ev) {
  const p = punteros.get(ev.pointerId);
  if (p) p.fin = true;
  if (![...punteros.values()].some((x) => !x.fin)) seccion.classList.remove('tocando');
}
function juntarTrazos() {
  e.trazos = [];
  for (const [id, p] of punteros) {
    if (p.toque) { e.trazos.push({ de: p.ultimo, a: p.ultimo, toque: true }); p.toque = false; }
    // Hasta cuatro tramos por cuadro: conserva las curvas sin recargar el equipo
    const salto = Math.max(1, Math.ceil(p.camino.length / 4));
    for (let i = p.camino.length - 1, puntos = []; i >= 0 || puntos.length; i -= salto) {
      if (i >= 0) { puntos.unshift(p.camino[i]); continue; }
      for (const a of puntos) { if (Math.hypot(a[0] - p.ultimo[0], a[1] - p.ultimo[1]) > 0.0008) { e.trazos.push({ de: p.ultimo, a, toque: false }); p.ultimo = a; } }
      break;
    }
    p.camino = [];
    if (p.fin) punteros.delete(id);
  }
  e.dentro = punteros.size > 0;
}
lienzo.addEventListener('pointerdown', bajar);
lienzo.addEventListener('pointermove', mover);
for (const tipo of ['pointerup', 'pointercancel', 'pointerleave']) lienzo.addEventListener(tipo, (ev) => { if (ev.type !== 'pointerup' || ev.pointerType !== 'mouse') soltar(ev); else seccion.classList.remove('tocando'); });
// Algunos navegadores desplazan la página aunque touch-action lo impida
lienzo.addEventListener('touchmove', (ev) => { if (inmersa && ev.cancelable) ev.preventDefault(); }, { passive: false });

// Pantalla completa: la página queda quieta y el botón Atrás del teléfono regresa a ella
const resto = [...document.querySelectorAll('.saltar, .barra, main > :not(.pausa), .pie')];
function sumergir(si) {
  if (inmersa === si) return;
  if (si) seccion.style.setProperty('--alto', `${seccion.offsetHeight}px`); // la página no brinca
  inmersa = si;
  punteros.clear();
  seccion.classList.toggle('inmersa', si);
  seccion.classList.remove('tocando', 'tocada');
  document.documentElement.classList.toggle('sin-desplazar', si);
  for (const x of resto) x.inert = si;
  if (!si && e.resp) respirar(false);
  medir();
  seguir();
  (si ? bSalir : bEntrar).focus({ preventScroll: true });
}
function entrar() {
  if (inmersa) return;
  try { history.pushState({ paisaje: true }, ''); } catch { /* sin historial, queda el botón Salir */ }
  if (pausa) pausar(false);
  sumergir(true);
}
function salir() {
  if (history.state?.paisaje) history.back(); else sumergir(false);
}
bEntrar.addEventListener('click', entrar);
bSalir.addEventListener('click', salir);
lienzo.addEventListener('click', (ev) => { if (!inmersa && ev.pointerType === 'touch') entrar(); });
addEventListener('popstate', () => sumergir(false));
addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && inmersa) salir(); });
if (history.state?.paisaje) history.replaceState(null, '');

lienzo.addEventListener('webglcontextlost', sinAnimacion);
bRespirar.addEventListener('click', () => respirar(!e.resp));
bPausar.addEventListener('click', () => pausar(!pausa));
for (const b of opciones) b.addEventListener('click', () => elegir(b.dataset.escena).catch(sinAnimacion));
if (pausa) bPausar.textContent = 'Dar movimiento';

const cerca = new IntersectionObserver(([v]) => { if (v.isIntersecting) { cerca.disconnect(); iniciar(); } }, { rootMargin: '600px' });
cerca.observe(seccion);
new IntersectionObserver((v) => { visible = v.at(-1).isIntersecting; anterior = 0; if (visible) seguir(); }).observe(lienzo);
