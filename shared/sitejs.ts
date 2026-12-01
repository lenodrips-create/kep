/**
 * JavaScript shipped with exported sites. Plain ES5-compatible code with no
 * dependencies so the site works on any static host.
 */

export const NAVIGATION_JS = String.raw`/* Navigation: mobile menu, sticky/transparent header, active links. */
(function () {
  'use strict';
  var navs = document.querySelectorAll('.c-navbar');
  Array.prototype.forEach.call(navs, function (nav) {
    var toggle = nav.querySelector('.c-navbar__toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    Array.prototype.forEach.call(nav.querySelectorAll('.c-navbar__menu a'), function (a) {
      a.addEventListener('click', function () { nav.classList.remove('is-open'); });
    });
    if (nav.classList.contains('is-sticky') || nav.classList.contains('is-transparent')) {
      var onScroll = function () { nav.classList.toggle('is-scrolled', window.scrollY > 24); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') Array.prototype.forEach.call(navs, function (n) { n.classList.remove('is-open'); });
  });
  document.addEventListener('click', function (e) {
    Array.prototype.forEach.call(navs, function (n) {
      if (n.classList.contains('is-open') && !n.contains(e.target)) n.classList.remove('is-open');
    });
  });
  // Highlight the current page even when files are served from a sub-folder.
  var file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  Array.prototype.forEach.call(document.querySelectorAll('.c-navbar__link'), function (a) {
    var href = (a.getAttribute('href') || '').split('#')[0].toLowerCase();
    if (href && href === file) { a.classList.add('is-active'); a.setAttribute('aria-current', 'page'); }
  });
})();
`;

export function mainJs(opts: { currency: string; checkoutUrl?: string; contactEmail?: string; siteKey: string; customJs?: string }): string {
  const config = JSON.stringify({ currency: opts.currency || 'USD', checkoutUrl: opts.checkoutUrl || '', email: opts.contactEmail || '', key: opts.siteKey });
  const custom = (opts.customJs || '').trim();
  return String.raw`/* Site behaviour: animations, lightbox, forms, cart. */
(function () {
  'use strict';
  var CONFIG = ${config};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ----- Broken image fallback ----- */
  var PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ebf2"/><stop offset="1" stop-color="#cfd5e2"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><g fill="none" stroke="#9aa3b5" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" transform="translate(340 240)"><rect x="0" y="0" width="120" height="100" rx="14"/><circle cx="38" cy="34" r="12"/><path d="M120 70 85 35 10 100"/></g></svg>');
  function fallback(img) {
    if (img.dataset.fallback) return;
    img.dataset.fallback = '1';
    img.src = PLACEHOLDER;
    img.classList.add('is-fallback');
  }
  $$('img').forEach(function (img) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fallback(img);
    img.addEventListener('error', function () { fallback(img); });
  });

  /* ----- Scroll animations ----- */
  var animated = $$('[data-animate]');
  if ('IntersectionObserver' in window && animated.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    animated.forEach(function (el) { io.observe(el); });
  } else {
    animated.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ----- Lightbox ----- */
  var links = $$('a[data-lightbox]');
  if (links.length) {
    var box, imgEl, capEl, group = [], index = 0;
    var build = function () {
      box = document.createElement('div');
      box.className = 'k-lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML = '<img alt=""><div class="k-lightbox__caption"></div><button class="k-lightbox__close" aria-label="Close">&times;</button><button class="k-lightbox__prev" aria-label="Previous">&#8249;</button><button class="k-lightbox__next" aria-label="Next">&#8250;</button>';
      document.body.appendChild(box);
      imgEl = $('img', box); capEl = $('.k-lightbox__caption', box);
      box.addEventListener('click', function (e) { if (e.target === box) close(); });
      $('.k-lightbox__close', box).addEventListener('click', close);
      $('.k-lightbox__prev', box).addEventListener('click', function () { show(index - 1); });
      $('.k-lightbox__next', box).addEventListener('click', function () { show(index + 1); });
    };
    var show = function (i) {
      index = (i + group.length) % group.length;
      var a = group[index];
      imgEl.src = a.getAttribute('href');
      var inner = a.querySelector('img');
      imgEl.alt = inner ? inner.alt : '';
      capEl.textContent = a.getAttribute('data-caption') || imgEl.alt || '';
      $('.k-lightbox__prev', box).style.display = $('.k-lightbox__next', box).style.display = group.length > 1 ? '' : 'none';
    };
    var close = function () {
      box.classList.remove('is-open');
      setTimeout(function () { box.style.display = 'none'; }, 200);
      document.body.style.overflow = '';
    };
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (!box) build();
        var name = a.getAttribute('data-lightbox');
        group = name ? links.filter(function (x) { return x.getAttribute('data-lightbox') === name; }) : [a];
        box.style.display = 'flex';
        show(group.indexOf(a));
        requestAnimationFrame(function () { box.classList.add('is-open'); });
        document.body.style.overflow = 'hidden';
      });
    });
    document.addEventListener('keydown', function (e) {
      if (!box || !box.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(index + 1);
      if (e.key === 'ArrowLeft') show(index - 1);
    });
  }

  /* ----- Toast ----- */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'k-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2200);
  }

  /* ----- Forms ----- */
  $$('form.c-form').forEach(function (form) {
    var status = $('.c-form__status', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var valid = true;
      $$('input, textarea, select', form).forEach(function (field) {
        var wrap = field.closest('.c-field');
        var ok = field.checkValidity() && !(field.type === 'email' && field.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value));
        if (wrap) wrap.classList.toggle('is-invalid', !ok);
        if (!ok) valid = false;
      });
      if (!valid) {
        status.textContent = 'Please fill in the highlighted fields.';
        status.className = 'c-form__status is-error';
        return;
      }
      var data = new FormData(form);
      var done = function () {
        status.textContent = form.getAttribute('data-success') || 'Thanks!';
        status.className = 'c-form__status is-success';
        form.reset();
      };
      var endpoint = form.getAttribute('data-endpoint');
      var mailto = form.getAttribute('data-mailto');
      if (endpoint) {
        var btn = $('button[type=submit]', form);
        if (btn) btn.disabled = true;
        fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
          .then(function (r) { if (!r.ok) throw new Error('Request failed'); done(); })
          .catch(function () { status.textContent = 'Sorry, something went wrong. Please try again.'; status.className = 'c-form__status is-error'; })
          .then(function () { if (btn) btn.disabled = false; });
      } else if (mailto) {
        var lines = [];
        data.forEach(function (v, k) { lines.push(k + ': ' + v); });
        window.location.href = 'mailto:' + mailto + '?subject=' + encodeURIComponent('Website enquiry') + '&body=' + encodeURIComponent(lines.join('\n'));
        done();
      } else {
        done();
      }
    });
  });

  /* ----- Cart ----- */
  var STORE = 'kep-cart-' + CONFIG.key;
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(STORE) || '[]') || []; } catch (e) { cart = []; }
  var money = function (n) {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: CONFIG.currency }).format(n); } catch (e) { return '$' + n.toFixed(2); }
  };
  var save = function () { try { localStorage.setItem(STORE, JSON.stringify(cart)); } catch (e) {} render(); };
  var count = function () { return cart.reduce(function (s, i) { return s + i.qty; }, 0); };
  var total = function () { return cart.reduce(function (s, i) { return s + i.qty * i.price; }, 0); };
  var drawer;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function ensureDrawer() {
    if (drawer) return drawer;
    drawer = document.createElement('div');
    drawer.className = 'k-cart';
    drawer.hidden = true;
    drawer.innerHTML = '<div class="k-cart__backdrop" data-cart-close></div><aside class="k-cart__panel" role="dialog" aria-label="Shopping cart"><div class="k-cart__head">Your cart<button type="button" data-cart-close aria-label="Close cart">&times;</button></div><div class="k-cart__items"></div><div class="k-cart__foot"><div class="k-cart__total"><span>Subtotal</span><strong></strong></div><a class="c-btn c-btn--primary c-btn--md k-cart__checkout" href="#">Checkout</a></div></aside>';
    document.body.appendChild(drawer);
    drawer.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-cart-close]')) openCart(false);
      var inc = t.closest('[data-inc]'); var dec = t.closest('[data-dec]');
      if (inc || dec) {
        var id = (inc || dec).getAttribute(inc ? 'data-inc' : 'data-dec');
        var item = cart.filter(function (i) { return i.id === id; })[0];
        if (item) { item.qty += inc ? 1 : -1; if (item.qty <= 0) cart = cart.filter(function (i) { return i.id !== id; }); save(); }
      }
    });
    $('.k-cart__checkout', drawer).addEventListener('click', function (e) {
      if (!cart.length) { e.preventDefault(); return; }
      if (CONFIG.checkoutUrl) return;
      e.preventDefault();
      var lines = cart.map(function (i) { return i.qty + ' x ' + i.name + ' — ' + money(i.price * i.qty); });
      lines.push('', 'Total: ' + money(total()));
      if (CONFIG.email) window.location.href = 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent('New order') + '&body=' + encodeURIComponent(lines.join('\n'));
      else toast('Checkout is not configured yet.');
    });
    return drawer;
  }
  function render() {
    $$('[data-cart-count]').forEach(function (el) { el.textContent = count(); el.style.display = count() ? '' : 'none'; });
    if (!drawer) return;
    var list = $('.k-cart__items', drawer);
    list.innerHTML = cart.length ? cart.map(function (i) {
      return '<div class="k-cart__item">' + (i.image ? '<img src="' + esc(i.image) + '" alt="">' : '<span></span>') + '<div><strong>' + esc(i.name) + '</strong><div class="k-cart__qty"><button type="button" data-dec="' + esc(i.id) + '" aria-label="Decrease">−</button>' + i.qty + '<button type="button" data-inc="' + esc(i.id) + '" aria-label="Increase">+</button></div></div><span>' + money(i.price * i.qty) + '</span></div>';
    }).join('') : '<div class="k-cart__empty">Your cart is empty.</div>';
    $('.k-cart__total strong', drawer).textContent = money(total());
    var checkout = $('.k-cart__checkout', drawer);
    checkout.setAttribute('href', CONFIG.checkoutUrl || '#');
  }
  function openCart(open) {
    ensureDrawer();
    render();
    drawer.hidden = !open;
    document.body.style.overflow = open ? 'hidden' : '';
  }
  $$('[data-add-to-cart]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-id');
      var item = cart.filter(function (i) { return i.id === id; })[0];
      if (item) item.qty += 1;
      else cart.push({ id: id, name: btn.getAttribute('data-name'), price: parseFloat(btn.getAttribute('data-price')) || 0, image: btn.getAttribute('data-image'), qty: 1 });
      save();
      toast('Added to cart — ' + btn.getAttribute('data-name'));
    });
  });
  $$('[data-cart-open]').forEach(function (btn) { btn.addEventListener('click', function () { openCart(true); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer && !drawer.hidden) openCart(false); });
  render();
})();
${custom ? `\n/* ----- Custom code ----- */\ntry {\n${custom}\n} catch (err) { console.error('Custom script error:', err); }\n` : ''}`;
}
