/**
 * Base stylesheet shipped with every generated site. Components are styled via
 * `.c-<type>` classes and theme CSS variables; per-element overrides come from
 * the generated `.n-<id>` rules that follow this sheet.
 */

export const BASE_CSS = String.raw`/* ---------- Reset ---------- */
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: var(--font-body);
  font-size: var(--base-size);
  line-height: 1.65;
  color: var(--c-text);
  background: var(--c-bg);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
  overflow-x: hidden;
}
img, video, iframe, svg { display: block; max-width: 100%; }
a { color: inherit; }
button { font: inherit; }
h1, h2, h3, h4, h5, h6, p, figure, blockquote { margin: 0; }
[id] { scroll-margin-top: 96px; }
::selection { background: color-mix(in srgb, var(--c-primary) 22%, transparent); }

/* ---------- Typography ---------- */
.c-heading {
  font-family: var(--font-heading);
  font-weight: var(--heading-weight);
  line-height: 1.12;
  letter-spacing: var(--heading-tracking);
  text-transform: var(--heading-transform);
  color: var(--c-heading);
  text-wrap: balance;
  overflow-wrap: break-word;
}
.c-heading--h1 { font-size: clamp(2.6rem, 2rem + 3.2vw, 4.75rem); line-height: 1.04; }
.c-heading--h2 { font-size: clamp(2rem, 1.6rem + 1.8vw, 3.25rem); line-height: 1.08; }
.c-heading--h3 { font-size: clamp(1.35rem, 1.2rem + 0.6vw, 1.75rem); }
.c-heading--h4 { font-size: 1.25rem; }
.c-heading--h5 { font-size: 1.1rem; }
.c-heading--h6 { font-size: 0.85rem; letter-spacing: 0.12em; text-transform: uppercase; }
.c-heading mark, .c-text mark { background: none; color: var(--c-primary); }
.c-heading em { font-style: italic; }
.c-text { font-size: 1.0625rem; overflow-wrap: break-word; }
.c-text a, .c-heading a { color: var(--c-primary); text-underline-offset: 3px; }

/* ---------- Layout ---------- */
.c-section {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding-top: 96px;
  padding-bottom: 96px;
  padding-left: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  padding-right: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}
.c-container { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
a.c-container, a.c-card { text-decoration: none; color: inherit; }
.c-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; width: 100%; }
.c-column { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.c-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; width: 100%; }
.c-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 28px;
  min-width: 0;
  background: var(--c-bg);
  border: 1px solid var(--c-border);
  border-radius: var(--radius-lg);
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
}
a.c-card:hover { transform: translateY(-3px); box-shadow: 0 18px 40px -18px rgba(15, 23, 42, .25); }
.c-divider { border: 0; border-top: 1px solid var(--c-border); width: 100%; margin: 0; }
.c-spacer { height: 48px; flex-shrink: 0; }

/* ---------- Buttons ---------- */
.c-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: .55em;
  width: fit-content;
  max-width: 100%;
  padding: .95em 1.55em;
  border: 1.5px solid transparent;
  border-radius: var(--radius-btn);
  font-family: var(--font-body);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: -0.005em;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: transform .2s ease, box-shadow .2s ease, background-color .2s ease, color .2s ease, border-color .2s ease, filter .2s ease;
}
.c-btn svg { width: 1.05em; height: 1.05em; flex-shrink: 0; transition: transform .2s ease; }
.c-btn:hover svg:last-child { transform: translateX(2px); }
.c-btn--sm { font-size: 13.5px; padding: .75em 1.15em; }
.c-btn--lg { font-size: 16.5px; padding: 1.1em 1.9em; }
.c-btn--primary { background: var(--c-primary); color: var(--c-on-primary); }
.c-btn--primary:hover { filter: brightness(1.08); transform: translateY(-1px); box-shadow: 0 10px 24px -10px color-mix(in srgb, var(--c-primary) 70%, transparent); }
.c-btn--secondary { background: var(--c-secondary); color: var(--c-bg); }
.c-btn--secondary:hover { transform: translateY(-1px); filter: brightness(1.15); }
.c-btn--outline { background: transparent; color: var(--c-heading); border-color: color-mix(in srgb, currentColor 30%, transparent); }
.c-btn--outline:hover { border-color: currentColor; }
.c-btn--ghost { background: color-mix(in srgb, currentColor 9%, transparent); color: inherit; }
.c-btn--ghost:hover { background: color-mix(in srgb, currentColor 15%, transparent); }
.c-btn--light { background: #fff; color: #111; }
.c-btn--light:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -12px rgba(0, 0, 0, .45); }
.c-btn--link { background: none; padding-left: 0; padding-right: 0; color: var(--c-primary); }
.c-btn--link:hover { text-decoration: underline; text-underline-offset: 4px; }

/* ---------- Icons & lists ---------- */
.c-icon { display: inline-flex; align-items: center; justify-content: center; width: fit-content; line-height: 0; flex-shrink: 0; text-decoration: none; }
.c-icon svg { width: 1em; height: 1em; }
.c-icon--circle, .c-icon--square { padding: .6em; background: color-mix(in srgb, currentColor 12%, transparent); }
.c-icon--circle { border-radius: 50%; }
.c-icon--square { border-radius: calc(var(--radius) * .85); }
.c-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.c-list li { display: flex; align-items: flex-start; gap: 12px; }
.c-list__icon { color: var(--c-primary); flex-shrink: 0; margin-top: .3em; line-height: 0; }
.c-list__icon svg { width: 1em; height: 1em; }

/* ---------- Media ---------- */
.c-image { position: relative; overflow: hidden; max-width: 100%; background: color-mix(in srgb, var(--c-surface) 70%, transparent); }
.c-image > img, .c-image > a > img { width: 100%; height: 100%; object-fit: inherit; object-position: inherit; border-radius: 0; }
.c-image > a { display: block; height: 100%; }
.c-image figcaption { padding-top: 10px; font-size: 14px; color: var(--c-muted); }
.c-image__empty, .c-video__empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 220px; height: 100%; color: var(--c-muted); font-size: 14px; background: var(--c-surface); }
.c-video { position: relative; overflow: hidden; background: #000; max-width: 100%; }
.c-video iframe, .c-video video { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; object-fit: cover; }
.c-video__empty { position: absolute; inset: 0; }
.c-gallery { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; width: 100%; }
.c-gallery__item { display: block; overflow: hidden; border-radius: var(--radius); background: var(--c-surface); }
.c-gallery__item img { width: 100%; height: 100%; object-fit: cover; transition: transform .6s cubic-bezier(.2, .7, .2, 1); }
a.c-gallery__item:hover img { transform: scale(1.045); }
.c-map { overflow: hidden; background: var(--c-surface); width: 100%; min-height: 200px; }
.c-map iframe { width: 100%; height: 100%; min-height: inherit; border: 0; }
img.is-fallback { object-fit: cover !important; }

/* ---------- Navigation bar ---------- */
.c-navbar {
  position: relative;
  z-index: 40;
  width: 100%;
  color: var(--c-heading);
  padding-left: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  padding-right: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  transition: background-color .3s ease, box-shadow .3s ease, color .3s ease;
}
.c-navbar.is-sticky { position: sticky; top: 0; }
.c-navbar.is-transparent { position: absolute; top: 0; left: 0; right: 0; background: transparent !important; border-color: transparent !important; }
.c-navbar.is-transparent.is-sticky { position: fixed; }
.c-navbar.is-transparent.is-scrolled { background: color-mix(in srgb, var(--c-bg) 92%, transparent) !important; color: var(--c-heading) !important; box-shadow: 0 1px 0 var(--c-border); backdrop-filter: saturate(1.4) blur(12px); }
.c-navbar.is-sticky.is-scrolled:not(.is-transparent) { box-shadow: 0 8px 30px -18px rgba(0, 0, 0, .35); }
.c-navbar__inner { display: flex; align-items: center; gap: 32px; min-height: 76px; }
.c-navbar__brand { display: inline-flex; align-items: center; gap: 10px; flex-shrink: 0; color: inherit; text-decoration: none; font-family: var(--font-heading); font-size: 21px; font-weight: 700; letter-spacing: -0.02em; line-height: 1; }
.c-navbar__brand img { height: 36px; width: auto; }
.c-navbar__menu { display: flex; align-items: center; gap: 30px; margin-left: auto; }
.c-navbar--center .c-navbar__menu { margin-right: auto; }
.c-navbar--center .c-navbar__actions { margin-left: 0; }
.c-navbar__link { position: relative; font-size: 15px; font-weight: 500; color: inherit; text-decoration: none; opacity: .72; transition: opacity .2s ease; }
.c-navbar__link:hover, .c-navbar__link.is-active { opacity: 1; }
.c-navbar__link.is-active::after { content: ""; position: absolute; left: 0; right: 0; bottom: -7px; height: 2px; border-radius: 2px; background: currentColor; }
.c-navbar__actions { display: flex; align-items: center; gap: 14px; }
.c-navbar__menu-cta { display: none !important; }
.c-navbar__toggle { display: none; position: relative; width: 42px; height: 42px; padding: 0; border: 0; border-radius: 10px; background: color-mix(in srgb, currentColor 8%, transparent); color: inherit; cursor: pointer; }
.c-navbar__toggle span { position: absolute; left: 12px; right: 12px; height: 2px; border-radius: 2px; background: currentColor; transition: transform .25s ease, opacity .2s ease, top .25s ease; }
.c-navbar__toggle span:nth-child(1) { top: 14px; }
.c-navbar__toggle span:nth-child(2) { top: 20px; }
.c-navbar__toggle span:nth-child(3) { top: 26px; }
.c-navbar.is-open .c-navbar__toggle span:nth-child(1) { top: 20px; transform: rotate(45deg); }
.c-navbar.is-open .c-navbar__toggle span:nth-child(2) { opacity: 0; }
.c-navbar.is-open .c-navbar__toggle span:nth-child(3) { top: 20px; transform: rotate(-45deg); }
.c-cart-btn { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer; }
.c-cart-btn:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.c-cart-count { position: absolute; top: 2px; right: 0; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--c-accent); color: #fff; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; }

/* ---------- Footer ---------- */
.c-footer {
  display: flex;
  flex-direction: column;
  gap: 56px;
  padding-top: 80px;
  padding-bottom: 36px;
  padding-left: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  padding-right: max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2));
  font-size: 15px;
}
.c-footer__top { display: grid; grid-template-columns: minmax(0, 1.7fr) repeat(auto-fit, minmax(150px, 1fr)); gap: 48px; }
.c-footer__brand { display: flex; flex-direction: column; gap: 18px; max-width: 360px; }
.c-footer__brand p { opacity: .72; line-height: 1.6; }
.c-footer__logo { font-family: var(--font-heading); font-size: 24px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.1; }
.c-footer__col h4 { margin: 0 0 18px; font-family: var(--font-body); font-size: 13px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; }
.c-footer__col ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.c-footer__col a { color: inherit; text-decoration: none; opacity: .7; transition: opacity .2s ease; }
.c-footer__col a:hover { opacity: 1; }
.c-footer__bottom { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; padding-top: 28px; border-top: 1px solid color-mix(in srgb, currentColor 16%, transparent); font-size: 14px; opacity: .65; }

/* ---------- Social ---------- */
.c-social { display: flex; flex-wrap: wrap; gap: 10px; width: fit-content; font-size: 18px; }
.c-social a { display: inline-flex; align-items: center; justify-content: center; color: inherit; text-decoration: none; transition: background-color .2s ease, transform .2s ease, opacity .2s ease; }
.c-social a svg { width: 1em; height: 1em; }
.c-social--circle a, .c-social--square a { width: 2.3em; height: 2.3em; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); }
.c-social--circle a { border-radius: 50%; }
.c-social--square a { border-radius: 10px; }
.c-social--circle a:hover, .c-social--square a:hover { background: color-mix(in srgb, currentColor 12%, transparent); transform: translateY(-2px); }
.c-social--plain a { opacity: .75; }
.c-social--plain a:hover { opacity: 1; }

/* ---------- Testimonials ---------- */
.c-testimonials { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; width: 100%; }
.c-testimonial { display: flex; flex-direction: column; gap: 22px; padding: 32px; border-radius: var(--radius-lg); background: var(--c-surface); border: 1px solid color-mix(in srgb, var(--c-border) 60%, transparent); }
.c-testimonial__stars { color: #f5b301; letter-spacing: 3px; font-size: 15px; line-height: 1; }
.c-testimonial__stars span { color: color-mix(in srgb, currentColor 25%, transparent); opacity: .35; }
.c-testimonial blockquote { flex: 1; margin: 0; font-size: 1.075rem; line-height: 1.7; color: var(--c-heading); }
.c-testimonial figcaption { display: flex; align-items: center; gap: 14px; }
.c-testimonial figcaption img, .c-testimonial__initial { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.c-testimonial__initial { display: grid; place-items: center; background: var(--c-primary); color: var(--c-on-primary); font-weight: 700; }
.c-testimonial figcaption div { display: flex; flex-direction: column; line-height: 1.35; }
.c-testimonial figcaption strong { color: var(--c-heading); font-weight: 600; }
.c-testimonial figcaption span { font-size: 14px; color: var(--c-muted); }

/* ---------- Pricing ---------- */
.c-pricing { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; width: 100%; align-items: stretch; }
.c-plan { position: relative; display: flex; flex-direction: column; gap: 22px; padding: 38px 32px 32px; background: var(--c-bg); border: 1px solid var(--c-border); border-radius: var(--radius-lg); }
.c-plan.is-featured { border: 2px solid var(--c-primary); box-shadow: 0 30px 60px -30px color-mix(in srgb, var(--c-primary) 55%, transparent); }
.c-plan__badge { position: absolute; top: -13px; left: 32px; padding: 5px 12px; border-radius: 999px; background: var(--c-primary); color: var(--c-on-primary); font-size: 12px; font-weight: 700; letter-spacing: .02em; }
.c-plan__name { font-family: var(--font-heading); font-size: 1.15rem; font-weight: 600; color: var(--c-heading); }
.c-plan__price { display: flex; align-items: baseline; gap: 6px; color: var(--c-heading); }
.c-plan__price span { font-family: var(--font-heading); font-size: 3rem; font-weight: 700; letter-spacing: -0.03em; line-height: 1; }
.c-plan__price small { font-size: 15px; color: var(--c-muted); }
.c-plan__desc { color: var(--c-muted); font-size: 15px; }
.c-plan__features { flex: 1; list-style: none; margin: 0; padding: 22px 0 0; border-top: 1px solid var(--c-border); display: flex; flex-direction: column; gap: 12px; font-size: 15px; }
.c-plan__features li { display: flex; gap: 10px; align-items: flex-start; }
.c-plan__features svg { color: var(--c-primary); margin-top: .3em; flex-shrink: 0; }
.c-plan__cta { width: 100%; }

/* ---------- Accordion ---------- */
.c-accordion { display: flex; flex-direction: column; width: 100%; border-top: 1px solid var(--c-border); }
.c-acc { border-bottom: 1px solid var(--c-border); }
.c-acc summary { display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 24px 0; list-style: none; cursor: pointer; font-family: var(--font-heading); font-size: 1.15rem; font-weight: 600; color: var(--c-heading); }
.c-acc summary::-webkit-details-marker { display: none; }
.c-acc summary i { line-height: 0; flex-shrink: 0; transition: transform .25s ease; color: var(--c-primary); }
.c-acc[open] summary i { transform: rotate(45deg); }
.c-acc__body { padding: 0 0 24px; color: var(--c-muted); max-width: 68ch; }

/* ---------- Logos ---------- */
.c-logos { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 20px 56px; width: 100%; }
.c-logos__item { font-family: var(--font-heading); font-size: 22px; font-weight: 700; letter-spacing: -0.02em; opacity: .65; line-height: 1; }
.c-logos__item img { height: 30px; width: auto; filter: grayscale(1); opacity: .8; }

/* ---------- Menu ---------- */
.c-menu { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 64px; row-gap: 28px; width: 100%; }
.c-menu-item { display: flex; flex-direction: column; gap: 6px; }
.c-menu-item__head { display: flex; align-items: baseline; gap: 12px; }
.c-menu-item__head h4 { font-family: var(--font-heading); font-size: 1.2rem; font-weight: 600; color: var(--c-heading); margin: 0; }
.c-menu-item__head i { flex: 1; min-width: 24px; border-bottom: 1px dotted color-mix(in srgb, currentColor 40%, transparent); transform: translateY(-4px); }
.c-menu-item__price { font-weight: 600; color: var(--c-primary); font-size: 1.05rem; }
.c-menu-item__tag { font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; background: color-mix(in srgb, var(--c-accent) 18%, transparent); color: var(--c-accent); align-self: center; }
.c-menu-item p { color: var(--c-muted); font-size: 15px; }

/* ---------- Products ---------- */
.c-products { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; width: 100%; }
.c-product { display: flex; flex-direction: column; gap: 16px; }
.c-product__media { position: relative; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--radius); background: var(--c-surface); }
.c-product__media img { width: 100%; height: 100%; object-fit: cover; transition: transform .6s cubic-bezier(.2, .7, .2, 1); }
.c-product:hover .c-product__media img { transform: scale(1.04); }
.c-product__badge { position: absolute; top: 14px; left: 14px; padding: 5px 11px; border-radius: 999px; background: var(--c-bg); color: var(--c-heading); font-size: 12px; font-weight: 700; box-shadow: 0 4px 14px rgba(0, 0, 0, .08); }
.c-product__info { display: flex; flex-direction: column; gap: 6px; flex: 1; }
.c-product__info h3 { font-family: var(--font-heading); font-size: 1.1rem; font-weight: 600; color: var(--c-heading); }
.c-product__price { display: flex; gap: 10px; align-items: baseline; font-weight: 600; color: var(--c-heading); }
.c-product__price s { color: var(--c-muted); font-weight: 400; font-size: 14px; }
.c-product__info p { color: var(--c-muted); font-size: 14.5px; }
.c-product__btn { width: 100%; }

/* ---------- Forms ---------- */
.c-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 20px; width: 100%; }
.c-field { display: flex; flex-direction: column; gap: 8px; grid-column: span 2; min-width: 0; }
.c-field--half { grid-column: span 1; }
.c-field label { font-size: 14px; font-weight: 600; color: var(--c-heading); }
.c-field label em { color: var(--c-accent); font-style: normal; }
.c-field input, .c-field textarea, .c-field select {
  width: 100%;
  padding: 13px 15px;
  border: 1px solid var(--c-border);
  border-radius: calc(var(--radius-sm) + 2px);
  background: var(--c-bg);
  color: var(--c-heading);
  font: inherit;
  font-size: 15px;
  transition: border-color .2s ease, box-shadow .2s ease;
}
.c-field textarea { resize: vertical; min-height: 130px; }
.c-field input:focus, .c-field textarea:focus, .c-field select:focus { outline: none; border-color: var(--c-primary); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c-primary) 16%, transparent); }
.c-field.is-invalid input, .c-field.is-invalid textarea, .c-field.is-invalid select { border-color: #e5484d; }
.c-field--check { flex-direction: row; align-items: center; gap: 10px; font-size: 15px; }
.c-field--check input { width: 18px; height: 18px; accent-color: var(--c-primary); }
.c-form__actions { grid-column: span 2; display: flex; align-items: center; flex-wrap: wrap; gap: 16px; }
.c-form__status { font-size: 15px; font-weight: 500; }
.c-form__status.is-success { color: #12a150; }
.c-form__status.is-error { color: #e5484d; }

/* ---------- Custom HTML ---------- */
.c-html { min-width: 0; }

/* ---------- Scroll animations ---------- */
[data-animate] { transition: opacity .9s cubic-bezier(.2, .7, .2, 1), transform .9s cubic-bezier(.2, .7, .2, 1); }
.js [data-animate]:not(.is-visible) { opacity: 0; }
.js [data-animate="fade-up"]:not(.is-visible) { transform: translateY(32px); }
.js [data-animate="zoom-in"]:not(.is-visible) { transform: scale(.94); }
.js [data-animate="slide-left"]:not(.is-visible) { transform: translateX(48px); }
.js [data-animate="slide-right"]:not(.is-visible) { transform: translateX(-48px); }
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  [data-animate] { transition: none !important; opacity: 1 !important; transform: none !important; }
}

/* ---------- Lightbox, cart & toast (created by js/main.js) ---------- */
.k-lightbox { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 48px 24px; background: rgba(8, 8, 12, .92); opacity: 0; transition: opacity .25s ease; }
.k-lightbox.is-open { opacity: 1; }
.k-lightbox img { max-width: min(1200px, 100%); max-height: 100%; border-radius: 8px; box-shadow: 0 30px 80px rgba(0, 0, 0, .5); }
.k-lightbox__caption { position: absolute; bottom: 18px; left: 0; right: 0; text-align: center; color: rgba(255, 255, 255, .8); font-size: 14px; }
.k-lightbox button { position: absolute; display: grid; place-items: center; width: 46px; height: 46px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .12); color: #fff; font-size: 22px; cursor: pointer; }
.k-lightbox button:hover { background: rgba(255, 255, 255, .22); }
.k-lightbox__close { top: 18px; right: 18px; }
.k-lightbox__prev { left: 18px; top: 50%; transform: translateY(-50%); }
.k-lightbox__next { right: 18px; top: 50%; transform: translateY(-50%); }
.k-cart { position: fixed; inset: 0; z-index: 900; }
.k-cart[hidden] { display: none; }
.k-cart__backdrop { position: absolute; inset: 0; background: rgba(10, 10, 15, .45); }
.k-cart__panel { position: absolute; top: 0; right: 0; bottom: 0; width: min(420px, 100%); display: flex; flex-direction: column; background: var(--c-bg); color: var(--c-text); box-shadow: -20px 0 60px rgba(0, 0, 0, .2); }
.k-cart__head { display: flex; align-items: center; justify-content: space-between; padding: 22px 24px; border-bottom: 1px solid var(--c-border); font-family: var(--font-heading); font-size: 20px; font-weight: 600; color: var(--c-heading); }
.k-cart__head button { border: 0; background: none; font-size: 26px; line-height: 1; cursor: pointer; color: inherit; }
.k-cart__items { flex: 1; overflow-y: auto; padding: 8px 24px; }
.k-cart__empty { padding: 48px 0; text-align: center; color: var(--c-muted); }
.k-cart__item { display: grid; grid-template-columns: 64px 1fr auto; gap: 14px; align-items: center; padding: 16px 0; border-bottom: 1px solid var(--c-border); }
.k-cart__item img { width: 64px; height: 64px; border-radius: 8px; object-fit: cover; background: var(--c-surface); }
.k-cart__item strong { display: block; color: var(--c-heading); font-weight: 600; font-size: 15px; }
.k-cart__qty { display: inline-flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 14px; }
.k-cart__qty button { width: 26px; height: 26px; border: 1px solid var(--c-border); border-radius: 6px; background: var(--c-bg); color: inherit; cursor: pointer; }
.k-cart__foot { display: flex; flex-direction: column; gap: 14px; padding: 22px 24px; border-top: 1px solid var(--c-border); }
.k-cart__total { display: flex; justify-content: space-between; font-size: 17px; color: var(--c-heading); }
.k-cart__foot .c-btn { width: 100%; }
.k-toast { position: fixed; left: 50%; bottom: 28px; z-index: 1100; transform: translate(-50%, 20px); padding: 12px 18px; border-radius: 999px; background: #111; color: #fff; font-size: 14px; font-weight: 500; opacity: 0; pointer-events: none; transition: opacity .25s ease, transform .25s ease; box-shadow: 0 12px 30px rgba(0, 0, 0, .25); }
.k-toast.is-visible { opacity: 1; transform: translate(-50%, 0); }
`;

/** Component rules that change across breakpoints. Goes into responsive.css. */
export const BASE_RESPONSIVE_CSS = String.raw`/* ---------- Tablet (≤ 991px) ---------- */
@media (max-width: 991px) {
  .c-navbar__toggle { display: inline-flex; }
  .c-navbar__menu {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    display: none;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    margin: 0;
    padding: 8px max(clamp(20px, 4vw, 40px), calc((100% - var(--maxw)) / 2)) 24px;
    background: var(--c-bg);
    color: var(--c-heading);
    border-bottom: 1px solid var(--c-border);
    box-shadow: 0 24px 40px -24px rgba(0, 0, 0, .25);
  }
  .c-navbar.is-open .c-navbar__menu { display: flex; }
  .c-navbar.is-open.is-transparent { background: var(--c-bg) !important; color: var(--c-heading) !important; }
  .c-navbar__link { padding: 15px 0; font-size: 17px; opacity: 1; border-bottom: 1px solid var(--c-border); }
  .c-navbar__link.is-active::after { display: none; }
  .c-navbar__link.is-active { color: var(--c-primary); }
  .c-navbar__actions { margin-left: auto; }
  .c-navbar__actions > .c-btn { display: none; }
  .c-navbar__menu-cta { display: inline-flex !important; width: 100%; margin-top: 18px; }
  .c-testimonials, .c-pricing { grid-template-columns: minmax(0, 1fr); }
  .c-products, .c-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .c-footer__top { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .c-footer__brand { grid-column: 1 / -1; }
}

/* ---------- Mobile (≤ 767px) ---------- */
@media (max-width: 767px) {
  body { font-size: calc(var(--base-size) - 0.5px); }
  .c-section { gap: 20px; }
  .c-columns { grid-template-columns: minmax(0, 1fr); gap: 32px; }
  .c-grid, .c-products, .c-menu { grid-template-columns: minmax(0, 1fr); }
  .c-gallery { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .c-form { grid-template-columns: minmax(0, 1fr); }
  .c-field, .c-field--half, .c-form__actions { grid-column: span 1; }
  .c-btn--lg { font-size: 15.5px; padding: 1em 1.6em; }
  .c-testimonial { padding: 26px; }
  .c-plan { padding: 34px 24px 26px; }
  .c-footer { padding-top: 64px; gap: 40px; }
  .c-footer__top { gap: 36px; }
  .c-footer__bottom { flex-direction: column; }
  .c-logos { gap: 16px 32px; }
  .c-logos__item { font-size: 18px; }
}
`;
