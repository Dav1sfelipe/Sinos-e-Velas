// ===== Tema de Natal =====
// Liga sozinho de 15 de novembro a 6 de janeiro (Dia de Reis) e desliga no resto do ano.
// Para desligar antes, troque "true" por "false" na linha abaixo.
const NATAL_ATIVO = true;

(function () {
  const today = new Date();
  const day = (today.getMonth() + 1) * 100 + today.getDate();
  if (!NATAL_ATIVO || (day > 106 && day < 1115)) return;
  document.documentElement.dataset.tema = 'natal';

  // Neve leve na seção de Natal
  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.querySelector('.natal-snow');
    const ctx = canvas && canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let flakes = [];
    let frame = 0;
    let last = 0;
    let visible = false;

    function draw(dt) {
      const { clientWidth: w, clientHeight: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      flakes.forEach((f) => {
        f.y += f.speed * dt;
        f.phase += dt * f.sway;
        if (f.y > h + 6) {
          f.y = -6;
          f.x = Math.random() * w;
        }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.phase) * 14, f.y, f.r, 0, 6.2832);
        ctx.fill();
      });
    }
    function tick(now) {
      draw(last ? Math.min((now - last) / 1000, 0.05) : 0);
      last = now;
      frame = visible ? requestAnimationFrame(tick) : 0;
    }
    function resize() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#FBF6F1';
      flakes = Array.from({ length: Math.min(80, Math.round((w * h) / 9000)) }, () => {
        const near = Math.random();
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.8 + near * near * 2.4,
          speed: 14 + near * 30,
          sway: 0.4 + Math.random() * 0.7,
          phase: Math.random() * 6.28,
          alpha: 0.2 + near * 0.45,
        };
      });
      draw(0);
    }
    new ResizeObserver(resize).observe(canvas);
    if (reduced) return;
    new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      last = 0;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    }).observe(canvas);
  });
})();
