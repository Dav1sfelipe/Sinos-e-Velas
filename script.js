// ===== Configuração =====
// Endereço que recebe o cadastro da newsletter.
// '/subscribe' só existe se você tiver um servidor próprio (como no localhost:3000).
// No GitHub Pages, troque por um serviço de formulário, ex.: 'https://formspree.io/f/SEU_ID'
const NEWSLETTER_ENDPOINT = '/subscribe';
const WHATSAPP_NUMBER = '5511963437508';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Navbar: fundo ao rolar =====
const navbar = document.querySelector('.navbar');
const onScroll = () => navbar && navbar.classList.toggle('scrolled', window.scrollY > 100);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ===== Menu mobile =====
const menuToggle = document.querySelector('.menu-toggle');
const navMenu = document.querySelector('.nav-menu');

function setMenu(open) {
  if (!menuToggle || !navMenu) return;
  navMenu.classList.toggle('active', open);
  menuToggle.classList.toggle('active', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
}

if (menuToggle && navMenu) {
  menuToggle.addEventListener('click', () => setMenu(!navMenu.classList.contains('active')));
  navMenu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));
}

// ===== Rolagem suave para âncoras (com desconto da navbar) =====
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const target = document.querySelector(anchor.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    window.scrollTo({ top: target.offsetTop - 80, behavior: 'smooth' });
  });
});

document.querySelectorAll('.cta-button').forEach((button) => {
  if (button.textContent.includes('Explorar')) {
    button.addEventListener('click', () => {
      const collection = document.querySelector('#collection');
      if (collection) window.scrollTo({ top: collection.offsetTop - 80, behavior: 'smooth' });
    });
  }
});

// ===== Carrossel (iframe) sincronizado com a rolagem =====
const carouselFrame = document.querySelector('.collection-carousel iframe');
const carouselStage = document.querySelector('.collection-scroll-stage');
const carouselBox = document.querySelector('.collection-carousel');

if (carouselFrame && carouselStage && carouselBox) {
  let scheduled = false;

  const syncCarousel = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (!carouselFrame.contentWindow) return;
      const stageRect = carouselStage.getBoundingClientRect();
      const stickyTop = parseFloat(getComputedStyle(carouselBox).top) || 0;
      const lead = Math.max(160, Math.min(window.innerHeight * 0.36, 320));
      const distance = carouselStage.offsetHeight - carouselFrame.offsetHeight + lead;
      const progress = distance > 0 ? (stickyTop + lead - stageRect.top) / distance : 0;
      const targetOrigin = window.location.origin === 'null' ? '*' : window.location.origin;
      carouselFrame.contentWindow.postMessage({ type: 'sinos-carousel-scroll', progress }, targetOrigin);
    });
  };

  window.addEventListener('scroll', syncCarousel, { passive: true });
  window.addEventListener('resize', syncCarousel);
  carouselFrame.addEventListener('load', syncCarousel);
  syncCarousel();
}

// ===== Revelar elementos ao rolar =====
// A classe "reveal" é adicionada por aqui: sem JS, o conteúdo continua visível.
if (!prefersReducedMotion && 'IntersectionObserver' in window) {
  const targets = document.querySelectorAll(
    '.section-label, .section-title, .about-text p, .feature-item, .testimonial-card, ' +
      '.newsletter-form-wrapper, .products-grid .product-card, .subsection-title',
  );

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
        // Remove as classes depois do efeito para não brigar com o hover dos cards
        setTimeout(() => el.classList.remove('reveal', 'is-visible'), 1200);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -60px 0px' },
  );

  targets.forEach((el, i) => {
    // Só esconde o que ainda está abaixo da tela
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('reveal');
    el.style.transitionDelay = `${(i % 3) * 90}ms`;
    revealObserver.observe(el);
  });
}

// ===== Botões de WhatsApp dos produtos =====
document.querySelectorAll('a[data-whatsapp]').forEach((link) => {
  const title = link.closest('.product-card')?.querySelector('h3')?.textContent.trim();
  if (!title) return;
  const message = `Olá! Tenho interesse em: ${title}`;
  link.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
});

// ===== Efeito 3D nos depoimentos (só com mouse) =====
if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
  document.querySelectorAll('.testimonial-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const rotateX = (e.clientY - r.top - r.height / 2) / 25;
      const rotateY = (r.width / 2 - (e.clientX - r.left)) / 25;
      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });
}

// ===== Vídeo da seção sensorial: pausa fora da tela =====
const sensoryVideo = document.querySelector('.background-video');
if (sensoryVideo && 'IntersectionObserver' in window) {
  new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) sensoryVideo.play().catch(() => {});
        else sensoryVideo.pause();
      }),
    { threshold: 0.25 },
  ).observe(sensoryVideo);
}

// ===== Newsletter =====
const newsletterForm = document.getElementById('newsletterForm');
if (newsletterForm) {
  const messageBox = document.getElementById('newsletterMessage');
  const emailInput = newsletterForm.querySelector('input[type="email"]');
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  emailInput.addEventListener('blur', () => {
    const invalid = emailInput.value && !emailRegex.test(emailInput.value);
    emailInput.style.borderColor = invalid ? '#D8727F' : '';
  });

  newsletterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, email } = Object.fromEntries(new FormData(newsletterForm));
    const button = newsletterForm.querySelector('button[type="submit"]');
    const originalText = button.textContent;

    messageBox.textContent = '';
    button.textContent = 'Enviando...';
    button.disabled = true;

    try {
      const response = await fetch(NEWSLETTER_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email, name }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível concluir o cadastro agora.');

      button.textContent = '✓ Cadastrado com sucesso!';
      button.style.background = '#6B8E23';
      newsletterForm.reset();
      messageBox.textContent = result.message || 'Cadastro concluído com sucesso!';
      messageBox.style.color = '#27632a';
    } catch (error) {
      button.textContent = 'Erro ao enviar';
      button.style.background = '#D8727F';
      messageBox.textContent = `${error.message} Se preferir, fale conosco pelo WhatsApp.`;
      messageBox.style.color = '#8b1a1a';
    }

    setTimeout(() => {
      button.textContent = originalText;
      button.style.background = '';
      button.disabled = false;
    }, 3000);
  });
}
