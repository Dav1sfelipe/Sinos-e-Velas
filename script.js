// ===== Configuração =====
// Cadastro da newsletter:
// - Deixe vazio para abrir o WhatsApp com o nome e o e-mail já preenchidos (funciona no GitHub Pages).
// - Ou cole aqui o endereço de um serviço de formulário, ex.: 'https://formspree.io/f/SEU_ID'
const NEWSLETTER_ENDPOINT = '';
const WHATSAPP_NUMBER = '5511963437508';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== Navbar: reforço do fundo ao rolar =====
const navbar = document.querySelector('.navbar');
const onScroll = () => navbar && navbar.classList.toggle('scrolled', window.scrollY > 40);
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

// A rolagem suave das âncoras agora é feita só pelo CSS (scroll-behavior + scroll-padding-top).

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

// ===== Revelar elementos ao rolar (discreto) =====
// A classe "reveal" é adicionada por aqui: sem JS, o conteúdo continua visível.
if (!prefersReducedMotion && 'IntersectionObserver' in window) {
  const targets = document.querySelectorAll(
    '.section .section-title, .about-figure, .feature-item, .testimonial-card, ' +
      '.newsletter-form-wrapper, .products-grid .product-card, .subsection-title',
  );

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-visible');
        revealObserver.unobserve(el);
        setTimeout(() => el.classList.remove('reveal', 'is-visible'), 1000);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -60px 0px' },
  );

  targets.forEach((el, i) => {
    // Só esconde o que ainda está abaixo da tela
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('reveal');
    el.style.transitionDelay = `${(i % 3) * 80}ms`;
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

// ===== WhatsApp flutuante: some onde a página já mostra um botão de WhatsApp =====
// No celular ele cobria o texto dos produtos (a regra visual está no CSS).
const whatsappFloat = document.querySelector('.whatsapp-float');
if (whatsappFloat && 'IntersectionObserver' in window) {
  const onScreen = new Set();
  const floatObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? onScreen.add(entry.target) : onScreen.delete(entry.target)));
    whatsappFloat.classList.toggle('is-redundant', onScreen.size > 0);
  });
  document.querySelectorAll('.hero-actions, .contact-intro .btn, .page-head .btn, .catalog').forEach((el) => floatObserver.observe(el));
}

// ===== Newsletter =====
const newsletterForm = document.getElementById('newsletterForm');
if (newsletterForm) {
  const messageBox = document.getElementById('newsletterMessage');
  const emailInput = newsletterForm.querySelector('input[type="email"]');
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  emailInput.addEventListener('blur', () => {
    const invalid = emailInput.value && !emailRegex.test(emailInput.value);
    emailInput.setAttribute('aria-invalid', invalid ? 'true' : 'false');
  });

  newsletterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, email } = Object.fromEntries(new FormData(newsletterForm));
    const button = newsletterForm.querySelector('button[type="submit"]');
    const originalText = button.textContent;

    // Sem endpoint configurado: abre o WhatsApp com o cadastro pronto para enviar
    if (!NEWSLETTER_ENDPOINT) {
      const text = `Olá! Quero receber as novidades da Sinos e Velas.\nNome: ${name}\nE-mail: ${email}`;
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
      messageBox.textContent = 'Abrimos o WhatsApp para você enviar o cadastro. Obrigada!';
      messageBox.style.color = '#0B6049';
      newsletterForm.reset();
      return;
    }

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

      button.textContent = 'Cadastrado com sucesso';
      newsletterForm.reset();
      messageBox.textContent = result.message || 'Cadastro concluído com sucesso!';
      messageBox.style.color = '#0B6049';
    } catch (error) {
      button.textContent = 'Erro ao enviar';
      messageBox.textContent = `${error.message} Se preferir, fale conosco pelo WhatsApp.`;
      messageBox.style.color = '#8b1a1a';
    }

    setTimeout(() => {
      button.textContent = originalText;
      button.disabled = false;
    }, 3000);
  });
}
