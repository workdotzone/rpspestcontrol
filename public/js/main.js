// RPS Pest Control — tiny progressive-enhancement script (no framework).
(function () {
  var toggle = document.getElementById('navToggle');
  var menu = document.getElementById('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('active');
      toggle.classList.toggle('active', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') menu.classList.remove('active');
    });
  }

  // FAQ accordions (button + .faq-answer pattern)
  document.querySelectorAll('.accordion-item .faq-question').forEach(function (btn, i) {
    var item = btn.closest('.accordion-item');
    var answer = item.querySelector('.faq-answer');
    if (answer) {
      answer.id = answer.id || 'faq-answer-' + i;
      btn.setAttribute('aria-controls', answer.id);
    }
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('type', 'button');
    btn.addEventListener('click', function () {
      var open = item.classList.toggle('active');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  // Scroll-to-top
  var top = document.getElementById('scrollToTop');
  if (top) {
    window.addEventListener('scroll', function () {
      top.classList.toggle('visible', window.scrollY > 600);
    }, { passive: true });
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // Track calls / WhatsApp / form submits when GA4 is enabled
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"], a[href*="wa.me"]');
    if (a && window.gtag) window.gtag('event', a.href.indexOf('tel:') === 0 ? 'click_call' : 'click_whatsapp', { link_url: a.href });
  });
  var form = document.getElementById('inquiryForm');
  if (form) {
    var hidden = document.createElement('input');
    hidden.type = 'hidden'; hidden.name = 'page'; hidden.value = location.pathname;
    form.appendChild(hidden);
    form.addEventListener('submit', function () { if (window.gtag) window.gtag('event', 'generate_lead'); });
  }
})();
