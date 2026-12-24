// Lago al amanecer. Las montañas se trazan en 3D una sola vez, al cargar; cada cuadro
// calcula cielo, luz, neblina y agua sobre ese relieve.
import { RUIDO, TONO, TRAMO } from './gl.js?v=2';

const F = 1.6, ALTO = 0.36; // encuadre: escala y alto del relieve
const LADO = 12, Z0 = 0.9; // zona del lago que ondea: tamaño y distancia a la cámara
const COMUN = `${RUIDO}
uniform float t,br,asp,ox; uniform vec2 res;
vec2 sol(){ return vec2(mix(.10,.20,smoothstep(.55,1.4,asp)),.098+.088*br); }
vec3 luzSol(){ return mix(vec3(1.,.40,.17),vec3(1.,.62,.34),br); }
// Color del aire: cálido alrededor del sol, frío lejos de él
vec3 aire(vec2 p){ float d=length((p-sol())*vec2(.8,1.)); return mix(vec3(.150,.235,.250),vec3(.86,.47,.27),exp(-d*3.1)*(.62+.38*br))*(.62+.50*br); }`;

const RELIEVE = `${RUIDO}
uniform float asp,ox; uniform vec2 res;
// Ruido de valor con derivadas
vec3 rd(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.); float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
const mat2 G=mat2(1.6,1.2,-1.2,1.6);
// Crestas erosionadas: las pendientes fuertes reciben menos detalle, como en la roca real
float roca(vec2 p,int n){ float s=0.,a=.5; vec2 d=vec2(0); for(int i=0;i<n;i++){ vec3 r=rd(p); float c=1.-abs(2.*r.x-1.); d+=r.yz*.55; s+=a*c*c/(1.+dot(d,d)*.55); a*=.5; p=G*p; } return s; }
float cumbre(vec2 p,vec2 c,float R,float H){ float r=length((p-c)*vec2(1.,.75))/R; return H*exp(-pow(r,1.45)*1.7)*(1.-smoothstep(1.2,2.,r)); }
float suelo(vec2 p,int n){
  float q=p.x/max(p.y,.5); float orilla=5.2+5.5*exp(-pow((q-.10)*3.6,2.))+.5*sin(q*17.)*.5; float m=smoothstep(0.,2.4,p.y-orilla);
  float k=roca(p*.33+vec2(3.1,.7),n);
  float h=m*(.05+.62*k*smoothstep(orilla,orilla+5.,p.y))*(.30+.70*smoothstep(.02,.45,abs(q-.13)));
  // Silueta inspirada en el Cerro de la Silla
  float s=max(cumbre(p,vec2(-6.1,14.),2.9,3.55),cumbre(p,vec2(-3.15,14.4),2.4,2.95)); s=max(s,cumbre(p,vec2(-4.6,14.2),3.6,2.15));
  h+=s*(.60+.86*k);
  h+=smoothstep(17.,24.,p.y)*(1.-smoothstep(27.,34.,p.y))*(.9+5.2*roca(p*.12+vec2(8.3,2.2),n))*(.42+.58*smoothstep(.0,.38,abs(q-.17)));
  return h*step(orilla,p.y)-.012;
}
float bosque(vec2 p,float h){ // copas cónicas, solo en laderas bajas
  float m=(1.-smoothstep(.55,1.15,h+.5*ruido(p*1.7)))*smoothstep(.0,.03,h)*smoothstep(.30,.52,ruido(p*2.3+4.)+.25); if(m<=.0||p.y>17.) return 0.;
  float s=.085; vec2 g=p/s,i=floor(g); float a=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); vec2 j=vec2(hash(c),hash(c+7.7)); float r=length(g-c-j)*1.25; a=max(a,(1.-r)*(.55+.45*hash(c+3.1))); }
  return max(a,0.)*.19*m; }
float alto(vec2 p){ float h=suelo(p,6); return h+bosque(p,h); }
// Pino en primer plano, con ramas por pisos
float pino(vec2 p,float H,float s){ float v=1.-p.y/H; if(v<0.||p.y<-.01) return 0.; float n=11.,k=v*n+.7*sin(p.x*70.+s*9.)*.4; float piso=fract(k); float w=H*.185*pow(v,.82)*(.42+.72*piso)*(.80+.4*hash(vec2(floor(k),s+step(0.,p.x)*3.)));
  w*=.86+.28*ruido(vec2(p.x*260.,p.y*230.)); return max(step(abs(p.x),w),step(abs(p.x),H*.010)); }
vec4 muestra(vec2 p){
  vec2 q=vec2(p.x+ox,p.y);
  // Tres filas de pinos en las orillas
  for(int c=0;c<3;c++){ float k=float(c),f=mix(15.,27.,k/2.); float x=q.x*f+k*3.37,i=floor(x); float lado=smoothstep(.20-.03*k,.56,abs(q.x-.06)/max(.55,min(1.,asp)));
    for(int j=-1;j<=1;j++){ float s=i+float(j); float h=hash(vec2(s,k+2.)); float H=(.034+.082*h*h+.03*hash(vec2(s,9.)))*lado*(1.12-.22*k); if(H<.012) continue;
      vec2 b=vec2((x-s-.5-(hash(vec2(s,k+5.))-.5)*.8)/f,q.y+.002-.004*k); if(pino(b,H,s+k*31.)>.5){ float luz=smoothstep(-.2,1.,b.x/(H*.13))*.10+.02; return vec4(luz*.42*(.5+ruido(q*300.)),.020+.016*k,(3.6+1.3*k)/40.,1.); } } }
  vec3 rd=normalize(vec3(q,1.)); float z=4.6; float h=0.; bool ok=false;
  for(int i=0;i<230;i++){ vec3 w=vec3(q*z,z); h=alto(w.xz); float d=w.y-h; if(d<.0007*z){ ok=true; break; } z+=max(d*.36,.0011*z); if(z>36.) break; }
  if(!ok) return vec4(0.);
  vec2 w=q*z; vec2 P=vec2(w.x,z); float e=.0016*z; int N=9; float hb=suelo(P,6),ar=bosque(P,hb);
  #define H2(v) (ar>.004?alto(v):suelo(v,N))
  float a=H2(P); vec3 n=normalize(vec3(a-H2(P+vec2(e,0)),e,a-H2(P+vec2(0,e))));
  float g=.035*z*.2; float valle=clamp(.5+(a-.25*(suelo(P+vec2(g,0),5)+suelo(P-vec2(g,0),5)+suelo(P+vec2(0,g),5)+suelo(P-vec2(0,g),5)))/g*1.1,.12,1.);
  vec3 L=normalize(vec3(.80,.36,.30)); float dif=max(dot(n,L),0.);
  if(dif>0.){ float so=1.,s=.03*z*.2; for(int i=0;i<26;i++){ vec3 o=vec3(P.x,a+.004*z,z)+L*s; float d=o.y-suelo(o.xz,5); so=min(so,14.*d/s); if(so<.02) break; s+=clamp(d*.7,.03,.5); } dif*=clamp(so,0.,1.); }
  float veta=.75+.5*fbm(P*7.+a*11.); float bos=smoothstep(.002,.03,ar); float hierba=smoothstep(.80,.93,n.y)*(1.-smoothstep(.8,1.8,a));
  float alb=mix(mix(.25*veta,.13,hierba),.055,bos); float cielo=(.42+.58*n.y)*valle*mix(1.,.55+ar*4.,bos);
  return vec4(dif*alb,cielo*alb,z/40.,1.);
}
void main(){ vec4 s=vec4(0); for(int i=0;i<4;i++){ vec2 j=vec2(float(i&1),float(i>>1))*.5-.25; vec2 f=uv+j/res; vec4 m=muestra(vec2((f.x*2.-1.)*asp/${F},f.y*${ALTO})); s+=m; } o=vec4(s.rgb/max(s.a,1.),s.a*.25); }`;

const CIELO = `${COMUN}
uniform sampler2D R,N; uniform float top,rasp;
vec4 rel(vec2 p){ if(p.y>${ALTO}||p.y<0.) return vec4(0); return textureLod(R,vec2(p.x*${F}/rasp*.5+.5,p.y/${ALTO}),0.); }
float nube(vec2 c){ vec2 w=vec2(fbm(c*.55+t*.006),fbm(c*.55+vec2(5.2,1.3))); return fbm(c*vec2(.75,1.25)+w*1.5+vec2(t*.012,0.)); }
void main(){
  vec2 p=vec2((uv.x*2.-1.)*asp/${F},uv.y*top),S=sol(); vec3 LS=luzSol(); float d=length(p-S),e=p.y;
  // Cielo
  vec3 c=mix(vec3(.80,.43,.25),vec3(.34,.40,.37),smoothstep(0.,.23,e)); c=mix(c,vec3(.075,.195,.235),smoothstep(.12,.46,e)); c=mix(c,vec3(.014,.058,.085),smoothstep(.34,.95,e)); c*=.60+.36*br;
  c+=LS*(.62*exp(-d*3.4)+.85*exp(-d*10.))*(.50+.55*br);
  // Nubes en perspectiva, iluminadas desde el sol
  { float y=1./(e+.115); vec2 q=vec2((p.x+ox*.3)*y*1.15,y*1.5); vec2 al=normalize(S-p+1e-4)*vec2(1.,-1.)*.22; float n=nube(q),m=nube(q+al);
    float den=smoothstep(.47,.76,n)*smoothstep(.10,.24,e)*(1.-.35*smoothstep(.5,.9,e)); float luz=clamp(.55+(n-m)*3.2,0.,1.4);
    vec3 som=mix(vec3(.105,.175,.205),vec3(.42,.27,.24),exp(-d*2.2)),cl=mix(vec3(.62,.40,.34),vec3(1.65,.86,.47),exp(-d*2.4)); c=mix(c,mix(som,cl,luz)*(.55+.55*br),den*.80);
    float ci=smoothstep(.50,.85,fbm(vec2(q.x*.7+q.y*1.9+t*.01,q.y*.32+q.x*.12)*vec2(.6,3.)))*smoothstep(.26,.5,e); c+=mix(vec3(.10,.13,.14),vec3(.42,.22,.14),exp(-d*1.6))*ci*.55*(.5+.6*br); }
  float aa=.7/res.y; c+=LS*vec3(9.,10.,10.)*(1.-smoothstep(.031-aa,.031+aa*3.,d))+LS*1.6*exp(-max(d-.031,0.)*46.);
  // Relieve con perspectiva aérea
  vec4 r=rel(p); float z=r.z*40.; vec3 A=aire(p);
  if(r.a>0.){ float esp=smoothstep(.085,.24,r.y+r.x*.4); vec3 tin=mix(vec3(.55,.92,.86),vec3(1.05,1.,.98),esp);
    r.x*=smoothstep(.002,.012,e); vec3 m=tin*(r.x*LS*vec3(3.1,3.0,3.1)*(.30+.80*br)+r.y*vec3(.40,.80,.98)*(.50+.38*br)); float ve=1.-exp(-max(z-3.2,0.)*.062); m=mix(m,A*.92,ve); m+=LS*.10*exp(-d*7.)*(.4+br);
    c=mix(c,m,r.a); }
  // Rayos de luz recortados por las cumbres
  { vec2 q=p; vec2 st=(S-p)/15.; float ab=0.,w=1.,sw=0.; q+=st*hash(gl_FragCoord.xy); for(int i=0;i<14;i++){ ab+=w*(1.-rel(q).a); sw+=w; w*=.93; q+=st; } ab/=sw; float an=atan(p.y-S.y,p.x-S.x); float haz=.62+.60*ruido(vec2(an*8.,t*.05))*ruido(vec2(an*19.+4.,t*.08)+3.)*2.; c+=LS*ab*haz*exp(-d*3.6)*.26*(.35+br); }
  // Neblina en capas; el cursor la aparta
  float ab=1.-clamp(textureLod(N,vec2(uv.x,.5+.5*uv.y),0.).x,0.,.92);
  for(int i=0;i<4;i++){ float k=float(i),lim=mix(22.,3.8,k/3.); float cap=mix(.135,.042,k/3.); vec2 q=vec2(p.x*(2.2+k*1.3)+t*(.010+.007*k)+k*5.,e*(11.+k*7.)-t*.006); float n=fbm(q+fbm(q*1.7+t*.01)*.9);
    float a=smoothstep(.22,.80,n)*exp(-pow(e/cap,1.6))*(r.a>0.?smoothstep(lim-3.,lim+2.,z):1.)*.88*ab; c=mix(c,A*(1.12+.25*n),a); }
  o=vec4(c,1.);
}`;

const AGUA = `${COMUN}${TONO}
uniform sampler2D E,A,N; uniform float top,niv,hz;
vec3 g2(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f); float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1)); return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx)); }
vec3 ver(vec2 p,float l){ return textureLod(E,vec2(p.x*${F}/asp*.5+.5,p.y/top),l).rgb; }
void main(){
  vec2 q=(gl_FragCoord.xy*2.-res)/res.y,p=vec2(q.x,q.y-hz)/${F}; vec3 c; vec2 S=sol();
  if(p.y>=0.) c=ver(p,0.);
  else {
    float z=1./max(-p.y,.0012); vec2 w=vec2(p.x*z,z),a=vec2(w.x/${LADO.toFixed(1)}+.5,(w.y-${Z0.toFixed(2)})/${LADO.toFixed(1)}),k=vec2(1.5/512.,0),gr=vec2(0);
    if(a.y<1.&&abs(a.x-.5)<.5) gr=vec2(texture(A,a+k.xy).x-texture(A,a-k.xy).x,texture(A,a+k.yx).x-texture(A,a-k.yx).x)*1.05*smoothstep(1.,.65,a.y);
    // Oleaje: cinco escalas; la brisa llega en rachas y deja zonas como espejo
    float racha=.30+.95*smoothstep(.34,.72,fbm(w*vec2(.16,.10)+t*.02)); vec2 u=w*vec2(1.,1.7); float fr=.9,am=.036; mat2 M=mat2(.80,.60,-.60,.80); vec2 og=vec2(0); mat2 Q=mat2(1.);
    for(int i=0;i<5;i++){ float fil=exp(-z*fr*.022); vec3 n=g2(u*fr+vec2(.4,1.)*t*(.32+.17*float(i))+float(i)*7.1); og+=(n.yz*Q)*am*fil; u=M*u; Q=M*Q; fr*=2.05; am*=.66; }
    gr+=og*vec2(.75,1.45)*racha;
    vec3 n=normalize(vec3(-gr.x,1.,-gr.y)),rd=normalize(vec3(p,1.)),r=reflect(rd,n); r.y=sqrt(r.y*r.y+.0004); vec2 rp=r.xy/max(r.z,.08);
    float rug=clamp(.9+z*.030*racha+length(gr)*7.,0.,4.5)+niv; float est=.006+.020*racha*smoothstep(1.,14.,z);
    vec3 re=ver(rp,rug)*.40+ver(rp+vec2(0,est),rug)*.24+ver(vec2(rp.x,abs(rp.y-est)),rug)*.24+ver(rp+vec2(0,est*2.6),rug+.7)*.12; re=min(re,vec3(5.));
    float f=.03+.97*pow(1.-clamp(dot(-rd,n),0.,1.),4.2); vec3 hondo=mix(vec3(.004,.030,.040),vec3(.020,.095,.105),.5+.5*fbm(w*.6))*(.65+.5*br); c=mix(hondo,re*vec3(.86,.94,.95),clamp(f*1.05,0.,1.));
    float de=pow(max(0.,1.-length((rp-S)*vec2(1.,.42))*3.1),9.); float ch=smoothstep(.62,.95,g2(w*vec2(9.,15.)+t*vec2(.5,1.1)).x)*exp(-z*.05); c+=luzSol()*de*(.35+3.2*ch)*(.35+br);
    // Estela: destellos cálidos por donde pasó el dedo
    if(a.y<1.&&a.y>0.&&abs(a.x-.5)<.5){ float es=texture(A,a).z; es*=smoothstep(1.,.8,a.y); float ce=smoothstep(.45,.95,g2(w*vec2(13.,20.)/(.6+z*.16)+t*vec2(.7,1.5)).x); c+=mix(luzSol(),vec3(1.,.86,.68),.55)*es*(.13+.75*ce+clamp(length(gr)*1.2,0.,.5)); }
    // Neblina rasante
    float ab=1.-clamp(textureLod(N,vec2(uv.x,.5+.5*p.y/top),0.).x,0.,.92); vec2 m=vec2(w.x*.22+t*.02,log(z)*2.2-t*.015); float ne=smoothstep(.25,.85,fbm(m*1.6+fbm(m*2.3)))*smoothstep(4.,26.,z)*.85+smoothstep(26.,120.,z)*.35; c=mix(c,aire(vec2(p.x,.01))*1.12,clamp(ne*ab,0.,.92));
  }
  c*=1.-.30*pow(length(q/vec2(max(asp,1.),1.))*.72,3.); c=tono(c*(1.18-.26*br)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.10); c+=(hash(gl_FragCoord.xy+fract(t))-.5)/160.; o=vec4(c,1.);
}`;

export function lago(g) {
  const { gl } = g, N = 512, FRANJAS = 24;
  const agua = g.doble(N, N), claro = g.doble(128, 128);
  const pRel = g.programa(RELIEVE), pCielo = g.programa(CIELO), pAgua = g.programa(AGUA);
  const onda = g.programa(`${TRAMO} uniform sampler2D A; uniform vec4 g; uniform vec2 g0; uniform float es; void main(){ vec2 p=vec2(1./${N}.); vec4 c=texture(A,uv);
    float s=texture(A,uv+vec2(p.x,0)).x+texture(A,uv-vec2(p.x,0)).x+texture(A,uv+vec2(0,p.y)).x+texture(A,uv-vec2(0,p.y)).x;
    float h=(c.x*2.-c.y)+.24*(s-4.*c.x); h*=.9945; vec2 b=smoothstep(vec2(0),vec2(.05),uv)*smoothstep(vec2(0),vec2(.05),1.-uv); h*=mix(.9,1.,b.x*b.y);
    float d=tramo(uv,g0,g.xy,vec2(1.))/g.z,k=exp(-d*d); h+=g.w*(1.-d*d)*k; h=clamp(h,-1.2,1.2);
    float e=(c.z*2.+texture(A,uv+vec2(p.x,0)).z+texture(A,uv-vec2(p.x,0)).z+texture(A,uv+vec2(0,p.y)).z+texture(A,uv-vec2(0,p.y)).z)/6.; o=vec4(h,c.x*mix(.9,1.,b.x*b.y),max(e*.988,es*k),1); }`);
  const aparta = g.programa(`${TRAMO} uniform sampler2D D; uniform vec4 g; uniform vec2 g0; uniform float asp,dt; void main(){ vec2 k=vec2(1./128.); float v=(texture(D,uv).x*2.+texture(D,uv+vec2(k.x,0)).x+texture(D,uv-vec2(k.x,0)).x+texture(D,uv+vec2(0,k.y)).x+texture(D,uv-vec2(0,k.y)).x)/6.; float d=tramo(uv,g0,g.xy,vec2(asp,1.8))/g.z; o=vec4(min(1.2,v*(1.-.42*dt)+g.w*exp(-d*d)),0,0,1); }`);
  let rel = null, nuevo = null, franja = 0, esc = null, resto = 0, gota = 1;
  const cima = (e) => (1 - e.hz) / F;
  const ondear = (a, b, r, f, es) => { g.pasar(onda, agua.b, { A: agua.a, g0: a, g: [...b, r, f], es }); agua.cambiar(); };
  const encuadre = (e) => { const k = Math.min(1, Math.max(0, (e.asp - 0.55) / 0.8)); return -0.17 * (1 - k * k * (3 - 2 * k)); };
  // Pasa un punto de la pantalla al plano del agua: [x, y, distancia]
  const aAgua = (e, [x, y]) => { const p = (y * 2 - 1 - e.hz) / F; if (p > -0.075) return null; const z = -1 / p; return [(x * 2 - 1) * e.asp / F * z / LADO + 0.5, (z - Z0) / LADO, z]; };
  const medir = (e) => {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, alto = Math.round(h * F * cima(e) / 2);
    if (!esc || esc.w !== w || esc.h !== alto) { if (esc) g.borrar(esc); esc = g.textura(w, alto); g.conNiveles(esc); }
    // El relieve solo se vuelve a trazar si cambia la forma de la pantalla; mientras, se sigue viendo el anterior
    if (Math.abs((nuevo ?? rel)?.asp - e.asp) <= 0.02) return;
    if (nuevo) g.borrar(nuevo);
    nuevo = Object.assign(g.textura(w, Math.round(h * F * ALTO / 2)), { asp: e.asp, ox: encuadre(e) }); franja = 0;
  };
  // Traza el relieve por franjas para no congelar la página
  const trazar = (n) => {
    if (!nuevo) return;
    gl.enable(gl.SCISSOR_TEST);
    for (; n > 0 && franja < FRANJAS; n--, franja++) { const x0 = Math.floor(nuevo.w * franja / FRANJAS), x1 = Math.floor(nuevo.w * (franja + 1) / FRANJAS); gl.scissor(x0, 0, x1 - x0, nuevo.h); g.pasar(pRel, nuevo, { asp: nuevo.asp, ox: nuevo.ox, res: [nuevo.w, nuevo.h] }); }
    gl.disable(gl.SCISSOR_TEST);
    if (franja === FRANJAS) { if (rel) g.borrar(rel); rel = nuevo; nuevo = null; }
  };
  const simular = (e, dt) => {
    // Cada tramo del dedo hunde el agua y deja estela; el grosor se ve igual cerca que lejos
    let pasos = 0;
    for (const { de, a, toque } of e.trazos) {
      const p = aAgua(e, a), q = aAgua(e, de) ?? p, v = Math.hypot((a[0] - de[0]) * e.asp, a[1] - de[1]);
      if (p) { ondear(q.slice(0, 2), p.slice(0, 2), Math.max(0.0068, 0.0034 * p[2]) * (toque ? 1.5 : 1), toque ? -0.55 : -Math.min(0.2, 0.05 + v * 2.4), toque ? 0.7 : 1); pasos++; }
      const alto = (y) => 0.5 + 0.5 * (y * 2 - 1 - e.hz) / F / cima(e); // 0.5 es el horizonte
      g.pasar(aparta, claro.b, { D: claro.a, asp: e.asp, dt: 0, g0: [de[0], alto(de[1])], g: [a[0], alto(a[1]), 0.085, Math.min(0.34, v * 7)] }); claro.cambiar();
    }
    if (e.trazos.length) gota = 2.5; else gota -= dt;
    if (gota < 0) { gota = e.resp ? 2.5 : 2 + Math.random() * 2.5; const p = aAgua(e, [0.15 + Math.random() * 0.7, 0.08 + Math.random() * 0.3]); if (p) { ondear(p.slice(0, 2), p.slice(0, 2), 0.012, -0.26, 0); pasos++; } }
    resto = Math.max(-2, resto + dt * 80 - pasos);
    while (resto >= 1) { ondear([0, 0], [0, 0], 0.01, 0, 0); resto--; }
    g.pasar(aparta, claro.b, { D: claro.a, asp: e.asp, dt, g0: [0, 0], g: [0, 0, 0.1, 0] }); claro.cambiar();
  };
  return {
    previo: 50, medir, simular,
    listo: () => !!rel,
    preparar: trazar,
    cuadro(e, dt) {
      trazar(2);
      simular(e, dt);
      const u = { t: e.t + 40, br: e.br, asp: e.asp, ox: rel.ox, rasp: rel.asp, top: cima(e), hz: e.hz, N: claro.a };
      g.pasar(pCielo, esc, { ...u, R: rel, res: [esc.w, esc.h] }); g.conNiveles(esc);
      g.pasar(pAgua, null, { ...u, E: esc, A: agua.a, niv: Math.log2(esc.h / 420), res: [gl.drawingBufferWidth, gl.drawingBufferHeight] });
    },
  };
}
