// Vela con humo que responde al cursor o al dedo, y respiración guiada.
const lienzo = document.querySelector('.vela');
const botonRespirar = document.querySelector('#respirar');
const botonApagar = document.querySelector('#apagar');
const textoFase = document.querySelector('.fase');
const g = lienzo.getContext('2d');
const calma = matchMedia('(prefers-reduced-motion: reduce)');
const INHALA = 4, EXHALA = 6; // segundos

const puntero = { x: -999, y: -999, vx: 0, vy: 0 };
let humo = [], viento = 0, brillo = 0, tiempo = 0, pendiente = 0;
let encendida = true, respirando = false, inicio = 0, fase = '';
let visible = false, cuadro = 0, anterior = 0;

const limitar = (n, m) => Math.max(-m, Math.min(m, n));

// Mancha suave que se repite para formar el humo
const mancha = document.createElement('canvas');
mancha.width = mancha.height = 64;
{
  const m = mancha.getContext('2d'), r = m.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(214,232,228,1)');
  r.addColorStop(0.45, 'rgba(214,232,228,.42)');
  r.addColorStop(1, 'rgba(214,232,228,0)');
  m.fillStyle = r;
  m.fillRect(0, 0, 64, 64);
}

function avanzar(dt) {
  const W = lienzo.clientWidth, H = lienzo.clientHeight, x0 = W / 2, y0 = H - 252;
  tiempo += dt / 60;
  const cerca = Math.max(0, 1 - Math.hypot(puntero.x - x0, puntero.y - y0) / 190);
  viento += (puntero.vx * cerca * 0.09 - viento * 0.07) * dt;
  if (encendida) pendiente += dt * 1.5;
  while (pendiente > 1) {
    pendiente--;
    humo.push({ x: x0 + viento * 5 + (Math.random() - 0.5) * 3, y: y0, vx: viento * 0.5, vy: -1.5 - Math.random() * 0.25, edad: 0, vida: 210 + Math.random() * 90 });
  }
  for (const h of humo) {
    h.edad += dt;
    const altura = Math.min(1, h.edad / 130);
    h.vx += (Math.sin(h.y * 0.021 + tiempo * 1.1) * 0.035 + Math.sin(h.y * 0.047 - tiempo * 1.7 + h.x * 0.01) * 0.025) * altura * dt;
    const dx = h.x - puntero.x, dy = h.y - puntero.y, f = Math.exp(-(dx * dx + dy * dy) / 5200);
    h.vx += (puntero.vx * 0.055 + dx * 0.0022) * f * dt;
    h.vy += puntero.vy * 0.04 * f * dt;
    h.vx *= 0.972 ** dt;
    h.vy += (-1.45 - h.vy) * 0.02 * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
  }
  humo = humo.filter((h) => h.edad < h.vida && h.y > -60);
  puntero.vx *= 0.86 ** dt;
  puntero.vy *= 0.86 ** dt;
}

function llama(x, y, ancho, alto, inclina, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - 4);
  g.bezierCurveTo(x - ancho * 1.5, y - 12, x - ancho + inclina * 0.3, y - alto * 0.6, x + inclina, y - 6 - alto);
  g.bezierCurveTo(x + ancho + inclina * 0.3, y - alto * 0.6, x + ancho * 1.5, y - 12, x, y - 4);
  g.fill();
}

function dibujar() {
  const W = lienzo.clientWidth, H = lienzo.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(W * k), h = Math.round(H * k);
  if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, W, H);
  const x = W / 2, y = H - 180;
  if (encendida) {
    const halo = g.createRadialGradient(x, y - 34, 4, x, y - 34, Math.min(W / 2, 170 + brillo * 90));
    halo.addColorStop(0, `rgba(255,205,140,${0.42 + brillo * 0.25})`);
    halo.addColorStop(1, 'rgba(255,205,140,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
  }
  for (const p of humo) {
    const f = p.edad / p.vida, r = 7 + f * 46;
    g.globalAlpha = 0.17 * Math.min(1, p.edad / 22) * (1 - f) ** 1.3;
    g.drawImage(mancha, p.x - r, p.y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#f7e6d8';
  g.beginPath();
  g.moveTo(x - 38, y + 6);
  g.quadraticCurveTo(x, y - 7, x + 38, y + 6);
  g.lineTo(x + 38, H - 62);
  g.quadraticCurveTo(x, H - 48, x - 38, H - 62);
  g.fill();
  g.fillStyle = encendida ? '#ffd2a0' : '#ead3c1';
  g.beginPath();
  g.ellipse(x, y + 6, 36, 8, 0, 0, 7);
  g.fill();
  g.strokeStyle = '#4a3230';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y + 5);
  g.quadraticCurveTo(x, y - 6, x + 1, y - 12);
  g.stroke();
  if (encendida) {
    const inclina = limitar(viento * 9, 26) + Math.sin(tiempo * 5) * 1.2, alto = 52 + brillo * 12 + Math.sin(tiempo * 7.3) * 1.6;
    llama(x, y, 13, alto, inclina, '#ffb45e');
    llama(x, y, 8, alto * 0.68, inclina, '#ffe9b8');
  }
}

function mostrarFase(texto) {
  if (texto !== fase) textoFase.textContent = fase = texto;
}

function pintar(ahora) {
  cuadro = 0;
  if (!visible) return;
  const dt = Math.min(2.5, (ahora - (anterior || ahora)) / 16.7);
  anterior = ahora;
  if (respirando) {
    const s = ((ahora - inicio) / 1000) % (INHALA + EXHALA), inhala = s < INHALA;
    brillo = inhala ? Math.sin((s / INHALA) * Math.PI / 2) : Math.cos(((s - INHALA) / EXHALA) * Math.PI / 2);
    mostrarFase(inhala ? 'Inhala' : 'Exhala');
  } else brillo *= 0.96 ** dt;
  if (calma.matches) {
    // Sin movimiento: humo quieto; la respiración se guía solo con el texto
    brillo = 0;
    if (!encendida) humo = [];
    else if (!humo.length) for (let i = 0; i < 260; i++) avanzar(1);
  } else avanzar(dt);
  dibujar();
  if (respirando || (!calma.matches && (encendida || humo.length))) seguir();
}

function seguir() {
  if (!cuadro) cuadro = requestAnimationFrame(pintar);
}

function alternarRespiracion(activa) {
  respirando = activa;
  inicio = performance.now();
  botonRespirar.textContent = activa ? 'Terminar' : 'Respirar con la vela';
  if (!activa) mostrarFase('');
  seguir();
}

botonRespirar.addEventListener('click', () => {
  if (!respirando && !encendida) botonApagar.click();
  alternarRespiracion(!respirando);
});
botonApagar.addEventListener('click', () => {
  encendida = !encendida;
  botonApagar.textContent = encendida ? 'Apagar la vela' : 'Encender la vela';
  if (!encendida && respirando) alternarRespiracion(false);
  seguir();
});
lienzo.addEventListener('pointermove', (e) => {
  const caja = lienzo.getBoundingClientRect(), x = e.clientX - caja.left, y = e.clientY - caja.top;
  if (puntero.x > -900) { puntero.vx = limitar(x - puntero.x, 14); puntero.vy = limitar(y - puntero.y, 14); }
  puntero.x = x;
  puntero.y = y;
});
for (const fin of ['pointerleave', 'pointercancel']) lienzo.addEventListener(fin, () => { puntero.x = puntero.y = -999; });

calma.addEventListener('change', seguir);
new ResizeObserver(seguir).observe(lienzo);
new IntersectionObserver((entradas) => {
  visible = entradas.at(-1).isIntersecting;
  anterior = 0;
  if (visible) seguir();
}).observe(lienzo);
