import { useEffect, useRef, useState } from 'react';
import type { Page, Project } from '@shared/types';
import { renderElements, pageFileName } from '@shared/render';
import { buildStyles, collectFontFamilies, renderDocument } from '@shared/site';
import { googleFontsUrl } from '@shared/theme';
import { cn } from '../lib/utils';
import { assetUrl } from '../lib/api';
import { NAVIGATION_JS, mainJs } from '@shared/sitejs';

export const resolveForBrowser = (src: string): string => (src?.startsWith('asset:') ? assetUrl(src.slice(6)) : src || '');

const FALLBACK_SCRIPT = `<script>(function(){var P='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ebf2"/><stop offset="1" stop-color="#cfd5e2"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/></svg>');function f(i){if(i.dataset.f)return;i.dataset.f=1;i.src=P;}document.querySelectorAll('img').forEach(function(i){if(i.complete&&!i.naturalWidth)f(i);i.addEventListener('error',function(){f(i)})});})();</script>`;

/** A full standalone HTML document for a page (used for thumbnails and version previews). */
export function previewDocument(project: Project, page: Page): string {
  const { style, responsive } = buildStyles(project, resolveForBrowser);
  const fonts = googleFontsUrl(collectFontFamilies(project));
  const body = renderElements(page.elements, { mode: 'preview', project, page, resolveAsset: resolveForBrowser, pageHref: (p) => pageFileName(p) });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${fonts ? `<link rel="stylesheet" href="${fonts}">` : ''}<style>${style}\n${responsive}\n[data-animate]{opacity:1!important;transform:none!important}html{scroll-behavior:auto}</style></head><body>${body}${FALLBACK_SCRIPT}</body></html>`;
}

/**
 * A fully interactive, self-contained page (inline CSS + site JavaScript) for
 * previewing without a server. Page links are intercepted by the host.
 */
export function interactiveDocument(project: Project, page: Page): string {
  const { style, responsive } = buildStyles(project, resolveForBrowser);
  const html = renderDocument(project, page, { resolveAsset: resolveForBrowser, fontsUrl: googleFontsUrl(collectFontFamilies(project)), mode: 'preview' });
  const safe = (code: string) => code.replace(/<\/(script|style)/gi, '<\\/$1');
  const js = mainJs({ currency: project.settings.currency, checkoutUrl: project.settings.checkoutUrl, contactEmail: project.settings.contactEmail, siteKey: project.id, customJs: project.customCode.js });
  // Handle links inside the preview (no server to serve other pages): page links are sent to the host.
  const linkScript = `<script>document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href')||'';if(h.charAt(0)==='#'){e.preventDefault();var t=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView({behavior:'smooth'});return;}var m=/^([\\w-]+\\.html)(#.*)?$/.exec(h);if(m){e.preventDefault();parent.postMessage({kepPreview:'navigate',file:m[1]},'*');return;}if(/^https?:/i.test(h)){e.preventDefault();window.open(h,'_blank','noopener');}},true);</script>`;
  return html
    .replace('<meta charset="utf-8">', () => `<meta charset="utf-8">\n  ${linkScript}`)
    .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${safe(style)}</style>`)
    .replace('<link rel="stylesheet" href="css/responsive.css">', () => `<style>${safe(responsive)}</style>`)
    .replace('<script src="js/navigation.js" defer></script>', () => `<script>${safe(NAVIGATION_JS)}</script>`)
    .replace('<script src="js/main.js" defer></script>', () => `<script>${safe(js)}</script>`);
}

/**
 * Scaled, non-interactive live preview of a website page.
 * Pass `src` for a served preview URL, or `html` for an inline document.
 */
export function SitePreview({ src, html, width = 1280, height = 820, className }: { src?: string; html?: string; width?: number; height?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / width));
    ro.observe(el);
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: '200px' });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, [width]);
  return (
    <div ref={box} className={cn('relative overflow-hidden bg-white', className)} style={{ aspectRatio: `${width} / ${height}` }}>
      {!loaded && <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-ink-700 to-ink-650" />}
      {visible && (
        <iframe
          title="Website preview"
          src={src}
          srcDoc={html}
          tabIndex={-1}
          aria-hidden="true"
          sandbox="allow-same-origin allow-scripts"
          onLoad={() => setLoaded(true)}
          className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
          style={{ width, height, transform: `scale(${scale})`, opacity: loaded ? 1 : 0, transition: 'opacity .3s' }}
        />
      )}
    </div>
  );
}
