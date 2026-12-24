import { TRAMO } from './gl.js?v=2';

// Fluido 2D (Navier-Stokes incompresible, proyección por Jacobi) que acumula cuánto se ha movido cada punto
export class Fluido {
  constructor(g, aspecto, altoVel, altoDesp) {
    this.g = g; this.asp = aspecto;
    const m = (h) => [Math.max(2, Math.round(h * aspecto)), h];
    this.vel = g.doble(...m(altoVel)); this.pre = g.doble(...m(altoVel)); this.aux = g.textura(...m(altoVel));
    this.desp = g.doble(...m(altoDesp));
    const C = 'uniform sampler2D V,P,D; uniform vec2 px; uniform float dt,asp;';
    this.p = {
      advectar: g.programa(`${C} uniform float dis; void main(){ vec2 v=texture(V,uv).xy; o=texture(D,uv-dt*v*vec2(1./asp,1.))/(1.+dis*dt); }`),
      gota: g.programa(`${C}${TRAMO} uniform vec2 c,c0; uniform vec4 val; uniform float r; void main(){ float d=tramo(uv,c0,c,vec2(asp,1.))/r; o=texture(D,uv)+val*exp(-d*d); }`),
      // Suma lo que avanzó el aire al desplazamiento acumulado
      sumar: g.programa(`${C} void main(){ vec4 q=texture(D,uv); vec2 d=q.xy+dt*texture(V,uv).xy; o=vec4(d*min(1.,.22/max(length(d),1e-4)),min(q.z,1.6),1); }`),
      rot: g.programa(`${C} void main(){ float l=texture(V,uv-vec2(px.x,0)).y,r=texture(V,uv+vec2(px.x,0)).y,b=texture(V,uv-vec2(0,px.y)).x,t=texture(V,uv+vec2(0,px.y)).x; o=vec4(r-l-t+b,0,0,1); }`),
      vort: g.programa(`${C} uniform float e; void main(){ float l=texture(D,uv-vec2(px.x,0)).x,r=texture(D,uv+vec2(px.x,0)).x,b=texture(D,uv-vec2(0,px.y)).x,t=texture(D,uv+vec2(0,px.y)).x,c=texture(D,uv).x;
        vec2 f=vec2(abs(t)-abs(b),abs(l)-abs(r)); f/=length(f)+1e-4; vec2 v=texture(V,uv).xy+f*c*e*dt; o=vec4(clamp(v,-3.,3.),0,1); }`),
      div: g.programa(`${C} void main(){ float l=texture(V,uv-vec2(px.x,0)).x,r=texture(V,uv+vec2(px.x,0)).x,b=texture(V,uv-vec2(0,px.y)).y,t=texture(V,uv+vec2(0,px.y)).y; vec2 c=texture(V,uv).xy;
        if(uv.x<px.x)l=-c.x; if(uv.x>1.-px.x)r=-c.x; if(uv.y<px.y)b=-c.y; if(uv.y>1.-px.y)t=-c.y; o=vec4(.5*(r-l+t-b),0,0,1); }`),
      jacobi: g.programa(`${C} void main(){ o=vec4((texture(P,uv-vec2(px.x,0)).x+texture(P,uv+vec2(px.x,0)).x+texture(P,uv-vec2(0,px.y)).x+texture(P,uv+vec2(0,px.y)).x-texture(D,uv).x)*.25,0,0,1); }`),
      grad: g.programa(`${C} void main(){ vec2 v=texture(V,uv).xy-.5*vec2(texture(P,uv+vec2(px.x,0)).x-texture(P,uv-vec2(px.x,0)).x,texture(P,uv+vec2(0,px.y)).x-texture(P,uv-vec2(0,px.y)).x); o=vec4(v,0,1); }`),
    };
  }
  // Empuja a lo largo del tramo c0-c
  gota(cual, c, val, r, c0 = c) { const d = this[cual]; this.g.pasar(this.p.gota, d.b, { D: d.a, c, c0, val, r, asp: this.asp }); d.cambiar(); }
  paso(dt, { disVel = 0.2, disDesp = 0.3, vorticidad = 6, extra } = {}) {
    const { g, p, vel, pre, aux, desp, asp } = this, px = [1 / vel.w, 1 / vel.h];
    g.pasar(p.advectar, vel.b, { V: vel.a, D: vel.a, dt, dis: disVel, asp }); vel.cambiar();
    extra?.();
    g.pasar(p.rot, aux, { V: vel.a, px });
    g.pasar(p.vort, vel.b, { V: vel.a, D: aux, px, dt, e: vorticidad }); vel.cambiar();
    g.pasar(p.div, aux, { V: vel.a, px });
    for (let i = 0; i < 18; i++) { g.pasar(p.jacobi, pre.b, { P: pre.a, D: aux, px }); pre.cambiar(); }
    g.pasar(p.grad, vel.b, { V: vel.a, P: pre.a, px }); vel.cambiar();
    g.pasar(p.advectar, desp.b, { V: vel.a, D: desp.a, dt, dis: disDesp, asp }); desp.cambiar();
    g.pasar(p.sumar, desp.b, { V: vel.a, D: desp.a, dt }); desp.cambiar();
  }
  soltar() { this.g.borrar(this.vel, this.pre, this.aux, this.desp); }
}
