// ===== Abertura: vela 3D da Sinos e Velas =====
// A cena é desenhada em tempo real (WebGL), sem vídeo e sem bibliotecas.
// - A vela acende sozinha ao abrir a página e ilumina o ambiente.
// - A chama se inclina quando o mouse ou o dedo passa perto.
// - Clicar na vela (ou no botão) apaga e acende.
// - A câmera se aproxima na abertura e acompanha o mouse de leve.
// - No tema de Natal (natal.js) entram a coroa de pinheiro, as bolas e as luzes.
// Sem WebGL, o CSS mostra uma imagem parada da mesma cena.
(function () {
  const hero = document.querySelector('.hero');
  const canvas = document.querySelector('.hero-canvas');
  const button = document.querySelector('.candle-toggle');
  if (!hero || !canvas) return;

  const useFallback = () => hero.classList.add('hero-static');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'low-power' });
  if (!gl) return useFallback();

  const xmas = document.documentElement.dataset.tema === 'natal';
  // Bolas de Natal sobre a mesa: x, z, raio, cor
  const BAUBLES = [
    [1.38, 1.72, 0.37, [0.62, 0.035, 0.05]],
    [-1.2, 1.98, 0.24, [0.85, 0.5, 0.16]],
    [-1.72, 1.4, 0.31, [0.74, 0.27, 0.32]],
  ];
  const glsl = (n) => n.toFixed(3);

  const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uCenter;   // posição da vela na tela, em pixels
uniform float uPx;      // tamanho de um pixel na cena
uniform float uTime, uLight, uGrow, uLean, uSmoke, uXmas;
uniform vec3 uRo, uFw, uRight, uUp; // câmera
uniform float uDist;
uniform sampler2D uLogo;

const float H = 1.72;    // altura do copo
const float WAX = 1.24;  // altura da cera
const float WR = 0.93;   // raio da cera
const vec3 FIRE = vec3(1.0, 0.55, 0.24);

float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }

vec3 flame(vec2 p){
  float h = .98 * uGrow;
  if (h < .02) return vec3(0.);
  float v = (p.y - 1.45) / h;
  if (v < -.06 || v > 1.05) return vec3(0.);
  float up = max(v, 0.);
  float x = p.x - uLean * .42 * up*up;
  x += (noise(vec2(uTime*.9, up*1.3 - uTime*1.5)) - .5) * .13 * up*up;
  float w = .41 * pow(up + .05, .55) * pow(max(1. - v, 0.), .92) * mix(.12, 1., min(uGrow, 1.1));
  float d = abs(x) / max(w, .001);
  float body = smoothstep(1.05, .45, d) * smoothstep(-.06, .06, v) * smoothstep(1.03, .82, v);
  vec3 c = mix(vec3(1., .33, .05), vec3(1., .76, .38), smoothstep(1., .25, d));
  c *= mix(.42, 1., smoothstep(.02, .42, v));
  vec3 base = vec3(.10, .20, .75) * smoothstep(.3, .0, v) * smoothstep(.15, .9, d) * smoothstep(1.25, .8, d);
  return c * body * 2.9 + base * .45;
}

// Copo + cera. Devolve cor e cobertura.
vec4 candle(vec3 ro, vec3 rd, float detail){
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), r2 = dot(ro.xz, ro.xz);
  float axis = abs(ro.x*rd.z - ro.z*rd.x) / sqrt(a);
  float aa = uPx * 1.3;
  float cover = 1. - smoothstep(1. - aa, 1. + aa*.2, axis);
  if (cover <= 0.) return vec4(0.);
  float hh = sqrt(max(b*b - a*(r2 - 1.), 0.));
  float t0 = (-b - hh)/a, t1 = (-b + hh)/a;
  vec3 p0 = ro + rd*t0, p1 = ro + rd*t1;

  vec3 col = vec3(0.); float T = 1.;
  float lit = uLight;

  // borda do copo
  float tr = (H - ro.y)/rd.y; vec3 pr = ro + rd*tr; float rr = length(pr.xz);
  float ringAA = uPx * 2.2;
  float ring = tr > 0. ? 1. - smoothstep(.022, .022 + ringAA, abs(rr - .968)) : 0.;
  vec3 ringCol = vec3(.11,.09,.10) + FIRE * lit * (.55 + .25*pr.x*pr.x);
  if (pr.z > 0.) { col += ring*ringCol*T*.85; T *= 1. - ring*.6; }

  // vidro da frente
  float front = smoothstep(-aa, aa, p0.y) * (1. - smoothstep(H - aa, H + aa, p0.y));
  if (front > 0.) {
    vec3 n = vec3(p0.x, 0., p0.z);
    float edge = pow(1. - clamp(dot(n, -rd), 0., 1.), 3.2);
    float ang = atan(n.x, n.z);
    float hgt = p0.y / H;
    col += front*T*edge*(vec3(.10,.08,.09) + FIRE*lit*(.12 + .5*hgt*hgt));
    float streak = smoothstep(.10, .0, abs(ang + .86) - .05) + .45*smoothstep(.05, .0, abs(ang - 1.02) - .015);
    streak *= smoothstep(.02, .14, hgt) * smoothstep(1., .86, hgt);
    col += front*T*streak*vec3(.075,.062,.066);
    T *= 1. - front*edge*.45;
    vec2 q = uXmas > .5 ? vec2(ang/.54 + .5, (p0.y - .37)/.77) : vec2(ang/.66 + .5, (p0.y - .17)/.94);
    if (detail > .5 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
      float m = texture2D(uLogo, q).a * front;
      vec3 foil = vec3(.50,.17,.24) * (.16 + lit*(.24 + .34*smoothstep(0.,1.2,p0.y)));
      col += T*m*foil; T *= 1. - m*.92;
    }
  }

  // pavio, chama e fumaça ficam no plano central
  float tb = -ro.z/rd.z; vec2 f = (ro + rd*tb).xy;
  float wickX = f.x - .10*max(f.y - 1.36, 0.);
  float wick = (1. - smoothstep(.019, .019 + aa, abs(wickX))) * smoothstep(WAX-.01, WAX+.02, f.y) * (1. - smoothstep(1.52, 1.54, f.y));

  // cera
  float hw = b*b - a*(r2 - WR*WR);
  float inWax = 1. - smoothstep(WR - aa, WR, axis);
  vec3 wax = vec3(0.); float waxA = 0.;
  if (hw > 0.) {
    float tw = (-b - sqrt(hw))/a; vec3 pw = ro + rd*tw;
    if (pw.y < WAX) {
      if (pw.y > .1) {
        vec3 n = vec3(pw.x, 0., pw.z)/WR;
        float depth = WAX - pw.y;
        float shape = .5 + .5*n.z;
        float grain = .965 + .07*fbm(vec2(atan(n.x,n.z)*5., pw.y*6.));
        wax = vec3(.93,.80,.76)*grain*(vec3(.055,.043,.050)*(.35 + .9*clamp(dot(n, normalize(vec3(-.8,0.,.6))),0.,1.)));
        wax += lit*grain*shape*mix(vec3(1.,.36,.15)*.42, vec3(1.,.66,.40)*1.15, exp(-depth*2.1));
        waxA = 1.;
      } else if (pw.y > 0.) {
        wax = vec3(.03,.02,.024) + FIRE*lit*(.10 + .22*smoothstep(.05,.0,abs(pw.y-.055)));
        waxA = .8;
      }
    } else if (rd.y < 0.) {
      vec3 pt = ro + rd*((WAX - ro.y)/rd.y); float r = length(pt.xz);
      if (r < WR) {
        float pool = 1. - smoothstep(.54, .60, r + .05*noise(pt.xz*4.));
        vec3 base = mix(vec3(.95,.82,.75), vec3(.98,.70,.46), pool*.7);
        wax = base*(vec3(.075,.06,.066) + lit*vec3(1.,.70,.44)*(1.35/(.55 + r*r*1.7)));
        vec3 rf = reflect(rd, vec3(0.,1.,0.));
        vec2 q = (pt + rf*(-pt.z/rf.z)).xy;
        if (pt.z > 0. && detail > .5) wax += flame(q)*pool*.22;
        wax *= mix(1., .82, smoothstep(.02,.0,abs(r - .57))*.6);
        waxA = 1.;
      }
    }
  }
  waxA *= inWax;
  if (f.y > WAX - .02 && f.y < 1.6) {
    vec3 wc = mix(vec3(.16,.11,.09), vec3(.02), smoothstep(1.34,1.46,f.y))*(.3 + lit);
    wc += vec3(1.,.26,.05)*smoothstep(1.47,1.53,f.y)*max(uGrow, uSmoke >= 0. ? exp(-uSmoke*1.6) : 0.)*1.3;
    col += T*wick*wc; T *= 1. - wick;
  }
  col += T*wax*waxA; T *= 1. - waxA;

  // vidro de trás e borda de trás
  if (pr.z <= 0.) { col += ring*ringCol*T*.7; T *= 1. - ring*.5; }
  if (p1.y > WAX && p1.y < H) { col += T*FIRE*lit*.10*(.4 + .6*(1. - abs(p1.x))); }
  float whole = smoothstep(-aa, aa, p0.y);
  return vec4(col, 1. - T) * cover * whole;
}

vec3 wall(vec3 p){
  vec3 d = vec3(0., 2.1, .0) - p; float d2 = dot(d, d);
  float plaster = .80 + .30*fbm(p.xy*.55 + 4.) + .07*fbm(p.xy*3.2);
  float light = 17. * (abs(d.z)/sqrt(d2)) / (d2*(.72 + d2*.016));
  vec3 albedo = vec3(.50,.25,.29)*plaster;
  if (uXmas > .5) {
    float side = abs(p.x + 2.55) - 1.6*(1. - p.y/3.5) + .5*(noise(p.xy*2.2) - .5);
    float tree = smoothstep(.45, -.45, side) * smoothstep(3.5, 3.1, p.y);
    albedo = mix(albedo, vec3(.075,.13,.085)*(.6 + .8*noise(p.xy*3.)), tree*.88);
  }
  return albedo*(vec3(.040,.030,.040) + FIRE*uLight*light*.5);
}
vec3 table(vec3 p){
  float r = length(p.xz), d2 = r*r + 4.4;
  float grain = .82 + .32*fbm(vec2(p.x*.8, p.z*7.));
  float shade = smoothstep(1.2, 3.9, r);
  vec3 l = vec3(.045,.034,.042)*(.25 + .75*smoothstep(1., 1.9, r));
  l += FIRE*uLight*(shade*15./(d2*sqrt(d2)) + .34*exp(-max(r-1.,0.)*2.1));
  if (uXmas > .5) {
    l *= 1. - .72*smoothstep(2.25, 1.7, r);
    ${BAUBLES.map(([x, z, r]) => `l *= 1. - .8*exp(-pow(length((p.xz - vec2(${glsl(x)}, ${glsl(z)}))*vec2(1., 1.1))/${glsl(r * 1.02)}, 3.));`).join('\n    ')}
  }
  return vec3(.36,.17,.17)*grain*l;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter)*uPx;
  vec3 ro = uRo;
  vec3 rd = normalize(uFw*uDist + uRight*uv.x + uUp*uv.y);

  const float WZ = -5.2;
  vec3 pw = ro + rd*((WZ - ro.z)/rd.z);
  vec3 col = wall(vec3(pw.xy, WZ));
  if (rd.y < 0.) {
    vec3 pt = ro + rd*(-ro.y/rd.y);
    if (pt.z > WZ) {
      vec3 tc = table(pt);
      vec3 rf = vec3(rd.x, -rd.y, rd.z);
      vec3 pwr = pt + rf*((WZ - pt.z)/rf.z);
      vec3 mirror = wall(pwr);
      vec4 m = candle(pt, rf, 0.);
      float seen = uXmas > .5 ? .22 : 1.; // a coroa encobre quase todo o reflexo do copo
      m *= seen;
      mirror = mirror*(1. - m.a) + m.rgb;
      mirror += flame((pt + rf*(-pt.z/rf.z)).xy)*step(0., pt.z)*seen;
      float fres = .13 + .55*pow(1. - abs(rd.y), 6.);
      tc += mirror*fres;
      col = mix(tc, col*.75, smoothstep(WZ + .5, WZ, pt.z));
    }
  }
  vec4 c = candle(ro, rd, 1.);
  col = col*(1. - c.a) + c.rgb;

  vec2 f = (ro + rd*(-ro.z/rd.z)).xy;
  vec3 fl = flame(f);
  col = col*(1. - .55*clamp(fl.r*.4, 0., 1.)) + fl;
  vec2 g = f - vec2(uLean*.12, 1.93);
  float gd = length(g*vec2(1., .82));
  col += FIRE*uLight*(.30*exp(-gd*3.4) + .085*exp(-gd*1.05));

  if (uSmoke >= 0. && f.y > 1.5) {
    float h = f.y - 1.53;
    float sx = f.x - .06 - (noise(vec2(h*1.7 - uTime*.75, 2.)) - .5)*.62*h - sin(h*3.4 - uTime*1.6)*.05*h - uLean*.3*h;
    float wd = .016 + .085*h;
    float s = exp(-sx*sx/(wd*wd)) * (.55 + .45*noise(vec2(sx*9./(.3+h), h*3.5 - uTime*1.3)));
    s *= smoothstep(0., .05, h) * smoothstep(uSmoke*1.05, uSmoke*1.05 - .7, h) * exp(-h*.85) * smoothstep(5., 1.6, uSmoke);
    col += vec3(.30,.25,.27)*s*.34;
  }

  col = 1. - exp(-col*1.55);
  col = pow(col, vec3(.4545));
  col += (hash(gl_FragCoord.xy + fract(uTime)) - .5)/160.;
  gl_FragColor = vec4(col, 1.);
}`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  // layout: [[atributo, quantidade de números], ...]
  function build(vertexSource, fragmentSource, layout) {
    const program = gl.createProgram();
    const shaders = [compile(gl.VERTEX_SHADER, vertexSource), compile(gl.FRAGMENT_SHADER, fragmentSource)];
    shaders.forEach((s) => gl.attachShader(program, s));
    layout.forEach(([name], i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Vela 3D:', shaders.map((s) => gl.getShaderInfoLog(s)).join(' ') || gl.getProgramInfoLog(program));
      return null;
    }
    const uniforms = {};
    const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < total; i++) {
      const { name } = gl.getActiveUniform(program, i);
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms, layout, stride: layout.reduce((sum, [, n]) => sum + n, 0) };
  }
  function mesh(data, stride) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { buffer, count: data.length / stride };
  }
  // Envia os valores do quadro e desenha uma malha
  function render(shader, geometry, values) {
    gl.useProgram(shader.program);
    Object.keys(shader.uniforms).forEach((name) => {
      const v = values[name];
      if (v === undefined) return;
      if (typeof v === 'number') gl.uniform1f(shader.uniforms[name], v);
      else gl['uniform' + v.length + 'fv'](shader.uniforms[name], v);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffer);
    let offset = 0;
    for (let i = 0; i < 6; i++) {
      if (!shader.layout[i]) {
        gl.disableVertexAttribArray(i);
        continue;
      }
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, shader.layout[i][1], gl.FLOAT, false, shader.stride * 4, offset * 4);
      offset += shader.layout[i][1];
    }
    gl.drawArrays(gl.TRIANGLES, 0, geometry.count);
  }

  const scene = build(VERTEX, FRAGMENT, [['p', 2]]);
  if (!scene) return useFallback();
  const screen = mesh([-1, -1, 3, -1, -1, 3], 2);
  const decor = createDecor();

  // Logo impressa no copo (transparente até a imagem carregar)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const logo = new Image();
  logo.onload = () => {
    try {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
      wake();
    } catch (e) {
      /* página aberta direto do disco: o copo fica sem logo */
    }
  };
  logo.src = 'assets/logo-sinos-e-velas.png';

  // ---------- Decoração: coroa de pinheiro, bolas, luzes e faíscas ----------
  // Geometria de verdade, na mesma câmera da cena. O copo encobre o que está atrás dele.
  function createDecor() {
    const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uRo, uFw, uRight, uUp;
uniform float uDist, uPx, uTime, uLight, uSpark;`;
    const PROJECT = `
uniform vec2 uCenter, uRes;
vec4 project(vec3 w){
  vec3 d = w - uRo; float z = dot(d, uFw);
  vec2 uv = vec2(dot(d, uRight), dot(d, uUp))*uDist/z;
  return vec4((uCenter + uv/uPx)/uRes*2. - 1., clamp((z - 2.)/16., 0., 1.)*2. - 1., 1.);
}`;
    const SHADE = `
const vec3 FIRE = vec3(1., .55, .24);
vec3 tone(vec3 c){ return pow(1. - exp(-c*1.55), vec3(.4545)); }
// O copo está na frente deste ponto?
float hidden(vec3 w, float top){
  vec3 d = w - uRo; float a = dot(d.xz, d.xz), b = dot(uRo.xz, d.xz), h = b*b - a*(dot(uRo.xz, uRo.xz) - .985);
  if (h <= 0.) return 0.;
  float t = (-b - sqrt(h))/a; float y = uRo.y + d.y*t;
  return t < 1. && y > 0. && y < top ? 1. : 0.;
}`;

    const needles = build(
      COMMON + PROJECT + `
attribute vec3 aPos; attribute vec4 aTint;
varying vec3 vPos; varying vec4 vTint;
void main(){ vPos = aPos; vTint = aTint; gl_Position = project(aPos); }`,
      COMMON + SHADE + `
varying vec3 vPos; varying vec4 vTint;
void main(){
  if (hidden(vPos, 1.72) > .5) discard;
  float r = length(vPos.xz);
  float glow = exp(-max(r - 1., 0.)*1.5);
  float top = smoothstep(.02, .38, vPos.y);
  vec3 light = vec3(.075,.062,.075) + vec3(.10,.065,.035)*top;
  light += FIRE*uLight*(1.25*glow*(.35 + .65*top) + .42*top);
  gl_FragColor = vec4(tone(vTint.rgb*light*vTint.a*1.5), 1.);
}`,
      [['aPos', 3], ['aTint', 4]],
    );

    const sprites = build(
      COMMON + PROJECT + `
attribute vec3 aCenter; attribute vec2 aCorner; attribute vec3 aInfo; attribute vec3 aColor;
varying vec2 vQ; varying vec3 vCenter, vColor, vInfo;
void main(){
  vec3 c = aCenter; float s = aInfo.x; vColor = aColor;
  if (aInfo.y > 2.5) { // faísca
    float a = aInfo.z*6.2832, k = fract(aInfo.z*37.7), age = uSpark*(.8 + .5*k);
    c += vec3(cos(a)*(.25 + .55*k), 1.1 + 1.3*fract(aInfo.z*91.3), sin(a)*.5)*age*(1. - .28*age) - vec3(0., .85*age*age, 0.);
    s *= max(0., 1. - age);
  }
  vCenter = c; vQ = aCorner; vInfo = vec3(s, aInfo.yz);
  gl_Position = project(c + (uRight*aCorner.x + uUp*aCorner.y)*s);
}`,
      COMMON + SHADE + `
varying vec2 vQ; varying vec3 vCenter, vColor, vInfo;
void main(){
  float l = length(vQ), kind = vInfo.y, seed = vInfo.z;
  if (l > 1.) discard;
  vec3 w = vCenter + (uRight*vQ.x + uUp*vQ.y)*vInfo.x;

  if (kind < .5) { // bola ou frutinha
    if (hidden(w, 1.72) > .5) discard;
    vec3 n = uRight*vQ.x + uUp*vQ.y - uFw*sqrt(1. - l*l);
    vec3 p = vCenter + n*vInfo.x, v = normalize(p - uRo), r = reflect(v, n);
    vec3 toFire = normalize(vec3(0., 2., 0.) - p), toJar = normalize(vec3(-p.x, .75 - p.y, -p.z));
    float near = 1./(.35 + .42*dot(p.xz, p.xz));
    // ambiente refletido: parede, mesa, copo aceso e chama
    vec3 env = mix(vec3(.030,.018,.022) + FIRE*uLight*.035, vec3(.055,.034,.042) + FIRE*uLight*.16, smoothstep(-.12, .2, r.y));
    float t = max(-dot(p.xz, r.xz)/max(dot(r.xz, r.xz), .001), 0.);
    vec3 q = p + r*t;
    float jar = smoothstep(1.06, .9, length(q.xz)) * smoothstep(-.05, .05, q.y) * smoothstep(1.36, 1.18, q.y) * step(.01, t);
    env = mix(env, vec3(.05,.04,.045) + vec3(1.,.60,.34)*uLight*.95, jar);
    env += vec3(1.,.72,.40)*(uLight*7.*pow(max(dot(r, toFire), 0.), 260.) + uLight*.5*pow(max(dot(r, toFire), 0.), 22.));
    env += vec3(.55,.46,.46)*smoothstep(.93, .965, dot(r, normalize(vec3(-.62,.62,.5))))*.32;
    float fres = .10 + .75*pow(1. - max(dot(n, -v), 0.), 4.);
    vec3 diffuse = vec3(.05,.04,.045)*(.6 + .4*n.y) + FIRE*uLight*near*(.55*max(dot(n, toJar), 0.) + .5*max(dot(n, toFire), 0.));
    vec3 c = vColor*(diffuse*.9 + env*1.5) + env*fres;
    c *= mix(.35, 1., smoothstep(-1., -.15, n.y));
    float edge = clamp((1. - l)*vInfo.x/uPx, 0., 1.);
    gl_FragColor = vec4(tone(c), edge);
    return;
  }

  float twinkle = .72 + .28*sin(uTime*(.7 + 1.5*fract(seed*13.7)) + seed*40.);
  vec3 c;
  if (kind < 1.5) { // luz desfocada ao fundo
    if (hidden(w, 1.24) > .5) discard;
    c = vColor*twinkle*smoothstep(1., .8, l)*(.6 + .4*smoothstep(.35, .92, l));
  } else { // luzinha da coroa ou faísca
    if (hidden(w, 1.72) > .5 && kind < 2.5) discard;
    float core = smoothstep(.2, .08, l), halo = exp(-l*4.6)*(1. - l);
    c = (vec3(1.,.93,.78)*core + vColor*halo*.9)*(kind > 2.5 ? 1. : twinkle);
  }
  gl_FragColor = vec4(c, 1.);
}`,
      [['aCenter', 3], ['aCorner', 2], ['aInfo', 3], ['aColor', 3]],
    );
    if (!needles || !sprites) return null;

    // Sorteio fixo: a cena sai igual em toda visita
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const between = (a, b) => a + (b - a) * random();
    const list = (n, make) => Array.from({ length: n }, (_, i) => make(i)).flat();
    const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    // kind: 0 bola, 1 luz ao fundo, 2 luzinha, 3 faísca
    const sprite = (center, size, kind, color) => {
      const s = random();
      return CORNERS.flatMap((corner) => [...center, ...corner, size, kind, s, ...color]);
    };

    // Coroa: ramos ao redor do copo, cada um com agulhas em volta do galho
    const wreath = [];
    for (let i = 0; i < 190; i++) {
      const angle = (i / 190) * 6.2832 + between(-0.04, 0.04);
      const level = i % 5;
      let r = [1.16, 1.36, 1.56, 1.26, 1.6][level] + between(-0.06, 0.06);
      let y = [0.2, 0.25, 0.17, 0.09, 0.06][level] + between(-0.04, 0.05);
      const outward = between(0.08, 0.6) * (level % 3 === 0 ? 0.55 : 1);
      const lift = between(-0.05, 0.2) * (level > 2 ? 0.3 : 1);
      const length = between(0.5, 0.72);
      let theta = angle;
      const tone = between(0.75, 1.25);
      const count = 44;
      for (let k = 0; k < count; k++) {
        const s = k / count;
        theta += ((length / count) * Math.cos(outward)) / r;
        r += (length / count) * Math.sin(outward) * 0.8;
        y += (length / count) * (lift - s * 0.28);
        const base = [Math.sin(theta) * r, Math.max(y, 0.04), Math.cos(theta) * r];
        const along = [Math.cos(theta), lift * 0.5, -Math.sin(theta)];
        const outer = [Math.sin(theta), 0, Math.cos(theta)];
        const spin = k * 2.4;
        const size = 0.2 * (1 - s * 0.55) * between(0.8, 1.15);
        const dir = [0, 1, 2].map((c) => along[c] * 0.75 + outer[c] * Math.cos(spin) * 0.75 + (c === 1 ? Math.sin(spin) * 0.75 : 0));
        const tip = base.map((b, c) => b + dir[c] * size);
        if (tip[1] < 0.015) tip[1] = 0.015;
        // largura voltada para a câmera
        const wide = [-dir[1], dir[0], 0];
        const wl = (Math.hypot(...wide) || 1) / 0.0115;
        const depth = 0.42 + 0.58 * Math.min(1, Math.max(0, base[1] / 0.3));
        const frost = random() > 0.93 ? 1 : 0;
        const green = [0.05 + 0.4 * frost, 0.135 + 0.33 * frost, 0.072 + 0.36 * frost].map((c) => c * tone);
        const light = green.map((c) => c * 1.9);
        wreath.push(...base.map((b, c) => b - wide[c] / wl), ...green, depth * 0.7);
        wreath.push(...base.map((b, c) => b + wide[c] / wl), ...green, depth * 0.7);
        wreath.push(...tip, ...light, depth);
      }
    }
    const onWreath = (angle, r, y) => [Math.sin(angle) * r, y, Math.cos(angle) * r];

    // Frutinhas vermelhas em trios, mais as bolas com tampinha dourada
    const berries = list(11, (i) => {
      const a = i * 0.571 + 0.22;
      return list(3, (k) => sprite(onWreath(a + [0, 0.075, 0.035][k], 1.5 + [0, 0.02, 0.09][k], 0.37 + [0, 0.01, -0.07][k]), between(0.05, 0.064), 0, [0.6, 0.03, 0.045]));
    });
    const baubles = BAUBLES.flatMap(([x, z, r, color]) => [
      ...sprite([x, r * 1.97, z], r * 0.17, 0, [0.8, 0.52, 0.2]),
      ...sprite([x, r, z], r, 0, color),
    ]);

    // Árvore ao fundo, feita de luzes desfocadas, com reflexo na mesa
    const GOLD = [0.95, 0.6, 0.25];
    const palette = [GOLD, GOLD, GOLD, [0.9, 0.42, 0.4], [0.75, 0.14, 0.12], [1, 0.78, 0.5]];
    const bokeh = [];
    const addLight = (x, y, size, color, power) => {
      bokeh.push(...sprite([x, y, -5.15], size, 1, color.map((c) => c * power)));
      if (y < 2.6) bokeh.push(...sprite([x, -y, -5.15], size * 1.35, 1, color.map((c) => c * power * 0.16)));
    };
    for (let i = 0; i < 64; i++) {
      const h = Math.pow((i + 0.5) / 64, 1.25);
      const x = Math.sin(i * 2.399) * 1.45 * (1 - h) * between(0.7, 1.02);
      addLight(-2.55 + x, 0.35 + h * 2.75, between(0.08, 0.17), palette[Math.floor(random() * 6)], between(0.3, 0.62));
    }
    addLight(-2.55, 3.3, 0.24, [1, 0.8, 0.5], 0.8);

    return {
      needles,
      sprites,
      wreath: mesh(wreath, needles.stride),
      balls: mesh([...berries, ...baubles], sprites.stride),
      bokeh: mesh(bokeh, sprites.stride),
      fairy: mesh(list(30, (i) => sprite(onWreath(i * 0.2094 + between(-0.05, 0.05), between(1.22, 1.72), between(0.24, 0.38)), 0.13, 2, [1, 0.62, 0.26])), sprites.stride),
      sparks: mesh(list(34, () => sprite([0.02, 1.55, 0], between(0.05, 0.1), 3, [1, 0.55, 0.18])), sprites.stride),
    };
  }

  // ---------- Estado ----------
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lit = reduced;
  let grow = reduced ? 1 : 0;
  let growSpeed = 0;
  let lean = 0;
  let leanSpeed = 0;
  let smoke = -1;
  let time = 3;
  let visible = true;
  let frame = 0;
  let last = 0;
  let quality = 1;
  let slowFrames = 0;
  let view = { x: 0, y: 0, unit: 1 };
  let intro = reduced ? 1 : 0; // aproximação da câmera na abertura
  let spark = -1; // faíscas ao acender
  let look = { x: 0, y: 0 };
  let lookTarget = { x: 0, y: 0 };
  const frameValues = {};

  function resize() {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    const mobile = w < 768;
    // Limita a resolução para não pesar em celulares e telas grandes
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (w * h))) * quality;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const unit = mobile ? Math.min(w * 0.205, h * 0.105) : Math.min(h * 0.2, w * 0.13);
    view = { x: w * (mobile ? 0.5 : 0.725), y: h * (mobile ? 0.295 : 0.56), unit };
    frameValues.uCenter = [view.x * dpr, (h - view.y) * dpr];
    frameValues.uPx = 1 / (unit * dpr);
    frameValues.uRes = [canvas.width, canvas.height];
    wake();
  }

  function draw() {
    const flicker = reduced ? 1 : 0.95 + 0.035 * Math.sin(time * 7.3) * Math.sin(time * 2.9) + 0.025 * Math.sin(time * 12.7 + 1);
    Object.assign(frameValues, {
      uTime: time % 600,
      uGrow: Math.max(grow, 0),
      uLight: Math.max(grow, 0) * flicker,
      uLean: lean,
      uSmoke: smoke,
      uSpark: spark,
      uXmas: xmas ? 1 : 0,
    });
    placeCamera();

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    render(scene, screen, frameValues);
    if (!decor) return;
    gl.enable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    if (xmas) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      gl.depthMask(false);
      render(decor.sprites, decor.bokeh, frameValues);
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      render(decor.needles, decor.wreath, frameValues);
      render(decor.sprites, decor.balls, frameValues);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.depthMask(false);
    if (xmas) render(decor.sprites, decor.fairy, frameValues);
    if (spark >= 0) render(decor.sprites, decor.sparks, frameValues);
    gl.depthMask(true);
  }

  // Câmera: aproxima e gira na abertura, respira devagar e acompanha o mouse
  function placeCamera() {
    const rest = Math.pow(1 - intro, 3);
    const yaw = -0.5 * rest + (reduced ? 0 : Math.sin(time * 0.23) * 0.035) + look.x * 0.13;
    const pitch = 0.188 + 0.16 * rest - look.y * 0.045;
    const dist = 8.55 * (1 + 0.32 * rest);
    const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    frameValues.uRo = [back[0] * dist, 1.15 + back[1] * dist, back[2] * dist];
    frameValues.uFw = back.map((n) => -n);
    frameValues.uRight = [Math.cos(yaw), 0, -Math.sin(yaw)];
    frameValues.uUp = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    frameValues.uDist = 8.55;
  }

  function step(dt) {
    time += dt;
    intro = Math.min(1, intro + dt / 4.2);
    look.x += (lookTarget.x - look.x) * Math.min(1, dt * 2.6);
    look.y += (lookTarget.y - look.y) * Math.min(1, dt * 2.6);
    if (spark >= 0) spark = spark > 1.3 ? -1 : spark + dt;
    if (lit) {
      growSpeed += ((1 - grow) * 16 - growSpeed * 4.6) * dt;
      grow += growSpeed * dt;
    } else {
      grow *= Math.exp(-dt * 13);
      growSpeed = 0;
      if (grow < 0.004) grow = 0;
    }
    leanSpeed += (-lean * 42 - leanSpeed * 5.5) * dt;
    lean = Math.max(-1.3, Math.min(1.3, lean + leanSpeed * dt));
    if (smoke >= 0) smoke = smoke > 5 ? -1 : smoke + dt;
  }

  function tick(now) {
    frame = 0;
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;

    // Aparelho lento: reduz a resolução aos poucos
    slowFrames = raw > 0.028 && raw < 0.3 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 24 && quality > 0.45) {
      quality *= 0.8;
      slowFrames = 0;
      resize();
    }

    // Passos curtos: o movimento dura o mesmo tempo em qualquer aparelho
    for (let rest = Math.min(raw, 0.25); rest > 0; rest -= 0.02) step(Math.min(rest, 0.02));

    draw();
    // Apagada e sem fumaça: para de desenhar e poupa bateria
    if (visible && (lit || grow > 0 || smoke >= 0)) frame = requestAnimationFrame(tick);
    else last = 0;
  }

  function wake() {
    if (reduced) return void requestAnimationFrame(draw);
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }

  function setLit(value) {
    if (value === lit) return;
    lit = value;
    if (reduced) grow = lit ? 1 : 0;
    else {
      smoke = lit ? -1 : 0;
      spark = lit ? 0 : -1;
    }
    if (button) button.textContent = lit ? 'Apagar a vela' : 'Acender a vela';
    wake();
  }

  // ---------- Interação ----------
  const toScene = (e) => {
    const box = hero.getBoundingClientRect();
    return { x: (e.clientX - box.left - view.x) / view.unit, y: (view.y - (e.clientY - box.top)) / view.unit };
  };
  const onCandle = (p) => Math.abs(p.x) < 1.05 && p.y > -1.25 && p.y < 1.45;

  let previous = null;
  hero.addEventListener('pointermove', (e) => {
    const p = toScene(e);
    if (previous && !reduced && lit) {
      const near = Math.exp(-(p.x * p.x + (p.y - 0.8) * (p.y - 0.8)) * 0.55);
      leanSpeed += Math.max(-1.2, Math.min(1.2, p.x - previous.x)) * near * 9;
    }
    previous = p;
    if (e.pointerType === 'mouse' && !reduced) {
      const box = hero.getBoundingClientRect();
      lookTarget = { x: ((e.clientX - box.left) / box.width) * 2 - 1, y: ((e.clientY - box.top) / box.height) * 2 - 1 };
    }
    hero.style.cursor = onCandle(p) ? 'pointer' : '';
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    previous = null;
    lookTarget = { x: 0, y: 0 };
  });
  let press = null;
  hero.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY }; });
  hero.addEventListener('click', (e) => {
    // Arrastar não conta como clique
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) return;
    if (e.target.closest('a, button, .hero-copy')) return;
    if (onCandle(toScene(e))) setLit(!lit);
  });

  if (button) {
    button.hidden = false;
    button.textContent = 'Apagar a vela';
    button.addEventListener('click', () => setLit(!lit));
  }

  canvas.addEventListener('webglcontextlost', () => {
    visible = false;
    if (button) button.hidden = true;
    useFallback();
  });

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    last = 0;
    if (visible) wake();
  }).observe(hero);
  new ResizeObserver(resize).observe(hero);
  resize();
  if (!reduced) setTimeout(() => { if (!lit) { lit = true; spark = 0; wake(); } }, 450);
})();
