// ===== Abertura: vela 3D da Sinos e Velas =====
// A cena é desenhada em tempo real (WebGL), sem vídeo e sem bibliotecas.
// - A vela acende sozinha ao abrir a página e ilumina o ambiente.
// - A chama se inclina quando o mouse ou o dedo passa perto.
// - Clicar na vela (ou no botão) apaga e acende.
// Sem WebGL, o CSS mostra uma imagem parada da mesma cena.
(function () {
  const hero = document.querySelector('.hero');
  const canvas = document.querySelector('.hero-canvas');
  const button = document.querySelector('.candle-toggle');
  if (!hero || !canvas) return;

  const useFallback = () => hero.classList.add('hero-static');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return useFallback();

  const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uCenter;   // posição da vela na tela, em pixels
uniform float uPx;      // tamanho de um pixel na cena
uniform float uTime, uLight, uGrow, uLean, uSmoke;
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
    vec2 q = vec2(ang/.66 + .5, (p0.y - .17)/.94);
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
  return vec3(.50,.25,.29)*plaster*(vec3(.040,.030,.040) + FIRE*uLight*light*.5);
}
vec3 table(vec3 p){
  float r = length(p.xz), d2 = r*r + 4.4;
  float grain = .82 + .32*fbm(vec2(p.x*.8, p.z*7.));
  float shade = smoothstep(1.2, 3.9, r);
  vec3 l = vec3(.045,.034,.042)*(.25 + .75*smoothstep(1., 1.9, r));
  l += FIRE*uLight*(shade*15./(d2*sqrt(d2)) + .34*exp(-max(r-1.,0.)*2.1));
  return vec3(.36,.17,.17)*grain*l;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter)*uPx;
  vec3 ro = vec3(0., 2.75, 8.4);
  vec3 fw = normalize(vec3(0., 1.15, 0.) - ro);
  vec3 up = vec3(0., -fw.z, fw.y);
  vec3 rd = normalize(fw*length(vec3(0.,1.15,0.) - ro) + vec3(uv.x,0.,0.) + up*uv.y);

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
      mirror = mirror*(1. - m.a) + m.rgb;
      mirror += flame((pt + rf*(-pt.z/rf.z)).xy)*step(0., pt.z);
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
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Vela 3D:', gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program));
    return useFallback();
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  ['uCenter', 'uPx', 'uTime', 'uLight', 'uGrow', 'uLean', 'uSmoke'].forEach((name) => {
    u[name] = gl.getUniformLocation(program, name);
  });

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

  function resize() {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    const mobile = w < 768;
    // Limita a resolução para não pesar em celulares e telas grandes
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (w * h))) * quality;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const unit = mobile ? Math.min(w * 0.235, h * 0.115) : Math.min(h * 0.215, w * 0.135);
    view = { x: w * (mobile ? 0.5 : 0.735), y: h * (mobile ? 0.3 : 0.575), unit };
    gl.uniform2f(u.uCenter, view.x * dpr, (h - view.y) * dpr);
    gl.uniform1f(u.uPx, 1 / (unit * dpr));
    wake();
  }

  function draw() {
    const flicker = reduced ? 1 : 0.95 + 0.035 * Math.sin(time * 7.3) * Math.sin(time * 2.9) + 0.025 * Math.sin(time * 12.7 + 1);
    gl.uniform1f(u.uTime, time % 600);
    gl.uniform1f(u.uGrow, Math.max(grow, 0));
    gl.uniform1f(u.uLight, Math.max(grow, 0) * flicker);
    gl.uniform1f(u.uLean, lean);
    gl.uniform1f(u.uSmoke, smoke);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function step(dt) {
    time += dt;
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
    else smoke = lit ? -1 : 0;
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
    hero.style.cursor = onCandle(p) ? 'pointer' : '';
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { previous = null; });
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
  if (!reduced) setTimeout(() => { if (!lit) { lit = true; wake(); } }, 450);
})();
