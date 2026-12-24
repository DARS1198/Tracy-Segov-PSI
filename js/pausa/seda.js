// Humo de seda. Cada velo es una lámina en 3D que se pliega; donde la lámina queda de canto
// se acumula humo y aparece un borde brillante, como en las fotografías de humo real.
import { RUIDO, TONO } from './gl.js?v=2';
import { Fluido } from './fluido.js?v=2';

const VELOS = 8;
const LAMINA = `
uniform sampler2D D; uniform float t,br,asp,nu,nv; out vec2 par; out vec3 cruz,pos; flat out float velo;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
// Punto de la lámina: u recorre el largo, v el ancho
vec3 punto(float u,float v,float k){
  float s=k*2.399+1.3,T=t*(.105+.018*k); float lado=mod(k,2.)*2.-1.;
  float x=(u-.5)*(asp+.9),c=x*1.15*lado;
  float alt=mix(1.45,1.,smoothstep(.5,1.4,asp)); float y=.17*sin(c*1.35+T*1.7+s)+.10*sin(c*2.9-T*1.3+s*2.1)+((k+.5)/8.-.5)*.62*(.75+.5*br)*(mod(k,2.)*.5+.6)+c*.10; y*=alt;
  float W=alt*(.23+.17*h1(s+4.))*(.72+.62*br)*(.65+.35*sin(u*5.1+s+T));
  float giro=1.9*sin(c*1.25+T*1.9+s*1.7)+1.15*sin(c*2.7-T*1.1+s)+T*.8; giro+=v*(.85*sin(c*1.9+T*1.4+s*3.)+.35*sin(c*4.3-T*2.+s));
  vec3 p=vec3(x,y,0.)+v*W*vec3(.30*sin(giro*.7+s),cos(giro),sin(giro));
  // Pliegues finos que viajan por la tela
  float a=v*2.6+c*3.1+T*2.3+s,b=v*4.7-c*4.4-T*1.7+s*1.9; p+=vec3(.022*sin(b+1.2*sin(a)),.040*sin(a+1.5*sin(b*.6))+.013*sin(v*11.+c*5.+T*3.+2.*sin(a)),.055*cos(a*1.1+sin(b)))*(.55+.7*br*.5);
  return p;
}
vec2 empuje(vec2 q){ vec2 c=q*vec2(1./asp,1.)+.5,b=smoothstep(vec2(0.),vec2(.16),c)*smoothstep(vec2(0.),vec2(.16),1.-c); return textureLod(D,clamp(c,.004,.996),0.).xy*b.x*b.y; }
// Una sola lectura: el empuje queda continuo y la tela nunca se rompe
vec3 mover(vec3 p){ return vec3(p.xy+empuje(p.xy),p.z); }
void main(){
  float fila=float(gl_InstanceID%int(nv)); velo=float(gl_InstanceID/int(nv)); int i=gl_VertexID; float u=float(i/2)/nu,v=(fila+float(i&1))/nv*2.-1.;
  vec3 p=mover(punto(u,v,velo)),pu=mover(punto(u+.003,v,velo)),pv=mover(punto(u,v+.012,velo));
  cruz=cross((pu-p)/.003,(pv-p)/.012); par=vec2(u,v); pos=p; gl_Position=vec4(p.xy*vec2(2./asp,2.),0.,1.);
}`;
const HUMO = `${RUIDO}
uniform float t,br,asp; in vec2 par; in vec3 cruz,pos; flat in float velo;
const vec3 A[8]=vec3[8](vec3(1.,.36,.17),vec3(.05,.42,.48),vec3(.78,.74,.66),vec3(1.,.50,.29),vec3(.12,.55,.58),vec3(.90,.62,.48),vec3(.10,.46,.52),vec3(1.,.42,.22));
const vec3 B[8]=vec3[8](vec3(1.,.66,.45),vec3(.30,.66,.66),vec3(.30,.60,.62),vec3(.45,.55,.56),vec3(.75,.80,.74),vec3(.10,.40,.46),vec3(.62,.76,.70),vec3(.95,.72,.55));
void main(){
  float L=length(cruz); vec3 n=cruz/max(L,1e-5); float canto=abs(n.z); int k=int(velo);
  float dens=.235/(abs(cruz.z)+.055*L+.028); dens=min(dens,7.); // humo acumulado al ver la lámina de canto
  // Hebras a lo largo de la tela
  float v=par.y,u=par.x; float w=v+.05*sin(u*9.+velo); float an=fwidth(w); float he=0.; he+=(ruido(vec2(w*21.,u*2.2+velo*7.))-.5)*.75*(1.-smoothstep(.02,.07,an)); he+=(ruido(vec2(w*64.,u*3.1+velo*3.))-.5)*.62*(1.-smoothstep(.006,.022,an)); he+=(ruido(vec2(w*170.,u*4.+velo))-.5)*.42*(1.-smoothstep(.002,.009,an));
  float vaho=.45+.95*smoothstep(.22,.80,fbm(vec2(u*5.5-t*.030,v*1.3+velo*5.)));
  float orilla=smoothstep(1.,.35,abs(v))*smoothstep(0.,.10,u)*smoothstep(1.,.90,u);
  vec3 H=normalize(vec3(-.45,.62,1.15)); vec3 N=n.z<0.?-n:n; float br1=pow(max(dot(N,H),0.),34.); float luz=.55+.45*dot(N,normalize(vec3(-.55,.75,.35)));
  vec3 c=mix(A[k],B[k],smoothstep(-.8,.9,v+.6*sin(u*4.+velo*1.7+t*.05))); c=mix(c,c*c*1.5,.35);
  float fondo=mix(.55,1.15,smoothstep(-.22,.22,pos.z));
  o=vec4((c*luz*1.25+mix(vec3(1.,.88,.76),c,.3)*br1*.55)*dens*(1.+he)*vaho*orilla*fondo*.128*(.82+.42*br),1.);
}`;
const FINAL = `${RUIDO}${TONO} uniform sampler2D D,M; uniform float hay; uniform vec2 res; uniform float t,br,asp,niv;
void main(){ vec2 q=(uv-.5)*vec2(asp,1.); vec3 h=textureLod(D,uv,0.).rgb; vec3 g1=textureLod(D,uv,niv+2.).rgb,g2=textureLod(D,uv,niv+4.).rgb,g3=textureLod(D,uv,niv+5.6).rgb;
  vec3 f=mix(vec3(.0085,.047,.060),vec3(.0016,.0095,.014),smoothstep(0.,1.05,length(q-vec2(.12,.10)))); f*=.8+.4*fbm(q*2.1+t*.012);
  // Humo nuevo que nace en el dedo
  if(hay>.5) for(int i=0;i<3;i++){ float k=float(i); vec2 w=q*(6.5+k*2.)+vec2(k*7.3,t*.16+k); vec2 de=(vec2(ruido(w),ruido(w+vec2(31.,17.)))-.5)*.72+(vec2(ruido(w*2.3+9.),ruido(w*2.3+vec2(5.,23.)))-.5)*.34; float es=texture(M,uv+de*vec2(1./asp,1.)*(.040+.030*k)).z; es*=es/(es+.25);
    h+=mix(k<1.5?vec3(1.,.46,.24):vec3(.42,.78,.76),vec3(1.,.90,.80),smoothstep(.15,.95,es))*es*(.45+.75*ruido(w*4.+de*9.)); }
  vec3 c=f+h*.86+g1*.10+g2*.13+g3*.16; float m=max(c.r,max(c.g,c.b)); c=mix(c,vec3(m)*vec3(1.,.93,.86),smoothstep(.9,3.2,m)*.5);
  c*=1.-.30*pow(length(q/vec2(max(asp,1.),1.))*1.35,3.); c=tono(c*1.32); c+=(hash(gl_FragCoord.xy+fract(t))-.5)/150.; o=vec4(c,1.); }`;

export function seda(g) {
  const { gl } = g, lamina = g.programa(HUMO, LAMINA), final = g.programa(FINAL), tope = (x, m) => Math.max(-m, Math.min(m, x));
  let f = null, luz = null, borde = null, trazo = -99;
  const medir = (e) => {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (!luz || luz.w !== w || luz.h !== h) { if (luz) g.borrar(luz); if (borde) g.borrar(borde); luz = g.textura(w, h); g.conNiveles(luz); borde = g.suave(w, h); }
    if (!f || Math.abs(f.asp - e.asp) > 0.02) { f?.soltar(); f = new Fluido(g, e.asp, e.movil ? 112 : 144, 448); }
  };
  const simular = (e, dt) => f.paso(dt, { disVel: 1.1, disDesp: 0.34, vorticidad: 0, extra: () => {
    if (e.trazos.length) trazo = e.t;
    for (const { de, a, toque } of e.trazos) {
      const vx = (a[0] - de[0]) * e.asp, vy = a[1] - de[1], v = Math.hypot(vx, vy);
      if (v > 0.0003) {
        // La tela se va con el dedo en el momento, y el aire que empuja la sigue moviendo después
        f.gota('desp', a, [tope(vx * 0.55, 0.06), tope(vy * 0.55, 0.06), 0, 0], 0.13, de);
        f.gota('desp', a, [0, 0, Math.min(0.55, 0.16 + v * 7), 0], 0.0085, de);
        f.gota('vel', a, [tope(vx * 4, 0.28), tope(vy * 4, 0.28), 0, 0], 0.12, de);
      }
      if (toque) { f.gota('desp', a, [0, 0, 0.6, 0], 0.016); for (let i = 0; i < 6; i++) { const w = i / 6 * 6.283; f.gota('vel', [a[0] + Math.cos(w) * 0.06 / e.asp, a[1] + Math.sin(w) * 0.06], [Math.cos(w) * 0.26, Math.sin(w) * 0.26, 0, 0], 0.08); } }
    }
  } });
  return {
    medir, simular,
    cuadro(e, dt) {
      simular(e, dt);
      const nu = e.movil ? 220 : 360, nv = e.movil ? 60 : 96;
      const destino = borde ?? luz; gl.bindFramebuffer(gl.FRAMEBUFFER, destino.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      g.pasar(lamina, destino, { D: f.desp.a, t: e.t + 60, br: e.br, asp: e.asp, nu, nv }, () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (nu + 1), nv * VELOS));
      gl.disable(gl.BLEND);
      if (borde) g.volcar(borde, luz);
      g.conNiveles(luz);
      g.pasar(final, null, { D: luz, M: f.desp.a, hay: e.t - trazo < 12 ? 1 : 0, res: [luz.w, luz.h], niv: Math.log2(luz.h / 512), t: e.t, br: e.br, asp: e.asp });
    },
  };
}
