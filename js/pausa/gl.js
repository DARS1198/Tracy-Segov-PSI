// Utilidades WebGL2 compartidas por las escenas de la pausa.
export const RUIDO = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ruido(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;
const VERTICES = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a*.5+.5; gl_Position=vec4(a,0,1); }`;

export class GL {
  constructor(lienzo) {
    const gl = this.gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('sin WebGL2');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vs = this.compilar(gl.VERTEX_SHADER, VERTICES);
  }
  compilar(tipo, fuente) {
    const { gl } = this, s = gl.createShader(tipo);
    gl.shaderSource(s, fuente); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  // vertices: sombreador de vértices propio; sin él, el programa cubre toda la pantalla
  programa(cuerpo, vertices) {
    const { gl } = this, p = gl.createProgram();
    gl.attachShader(p, vertices ? this.compilar(gl.VERTEX_SHADER, `#version 300 es\nprecision highp float; precision highp sampler2D;\n${vertices}`) : this.vs);
    gl.attachShader(p, this.compilar(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; precision highp sampler2D;\n${vertices ? '' : 'in vec2 uv;'} out vec4 o;\n${cuerpo}`));
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name, type } = gl.getActiveUniform(p, i); u[name] = [gl.getUniformLocation(p, name), type]; }
    return { p, u };
  }
  textura(w, h) {
    const { gl } = this, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h };
  }
  // Activa niveles de detalle, para leer reflejos y sombras difuminados
  conNiveles(x) { const { gl } = this; gl.bindTexture(gl.TEXTURE_2D, x.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); }
  // Lienzo intermedio con bordes suavizados (MSAA); null si el equipo no lo permite
  suave(w, h) {
    const { gl } = this, n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0);
    if (!n) return null;
    const r = gl.createRenderbuffer(), f = gl.createFramebuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) return { r, f, w, h };
    gl.deleteRenderbuffer(r); gl.deleteFramebuffer(f); return null;
  }
  volcar(x, destino) {
    const { gl } = this;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, x.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, destino.f);
    gl.blitFramebuffer(0, 0, x.w, x.h, 0, 0, x.w, x.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  doble(w, h) { return { a: this.textura(w, h), b: this.textura(w, h), w, h, cambiar() { [this.a, this.b] = [this.b, this.a]; } }; }
  borrar(...ts) { for (const x of ts) for (const t of x.a ? [x.a, x.b] : [x]) { this.gl.deleteTexture(t.t ?? null); this.gl.deleteRenderbuffer(t.r ?? null); this.gl.deleteFramebuffer(t.f); } }
  // Dibuja un programa a pantalla completa en una textura (o en el lienzo si destino es null)
  pasar(prog, destino, valores, dibujar = () => this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)) {
    const { gl } = this; let n = 0;
    gl.useProgram(prog.p);
    for (const [k, v] of Object.entries(valores)) {
      const u = prog.u[k]; if (!u) continue;
      if (u[1] === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(u[0], n++); }
      else if (typeof v === 'number') gl.uniform1f(u[0], v);
      else gl[`uniform${v.length}f`](u[0], ...v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, destino ? destino.f : null);
    gl.viewport(0, 0, destino ? destino.w : gl.drawingBufferWidth, destino ? destino.h : gl.drawingBufferHeight);
    dibujar();
  }
}

// Distancia a un tramo: el trazo queda continuo aunque el dedo vaya rápido
export const TRAMO = `float tramo(vec2 p,vec2 a,vec2 b,vec2 k){ vec2 q=(p-a)*k,l=(b-a)*k; return length(q-l*clamp(dot(q,l)/max(dot(l,l),1e-9),0.,1.)); }`;

// Curva de película: evita que el sol y los brillos se quemen
export const TONO = `
vec3 tono(vec3 x){ x*=.82; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }`;
