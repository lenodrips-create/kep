import { useEffect, useRef, useState } from 'react';
import type { Page, Project } from '@shared/types';
import { renderElements, pageFileName } from '@shared/render';
import { buildStyles, collectFontFamilies } from '@shared/site';
import { googleFontsUrl } from '@shared/theme';
import { cn } from '../lib/utils';

export const resolveForBrowser = (src: string): string => (src?.startsWith('asset:') ? `/api/assets/${src.slice(6)}/file` : src || '');

const FALLBACK_SCRIPT = `<script>(function(){var P='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ebf2"/><stop offset="1" stop-color="#cfd5e2"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/></svg>');function f(i){if(i.dataset.f)return;i.dataset.f=1;i.src=P;}document.querySelectorAll('img').forEach(function(i){if(i.complete&&!i.naturalWidth)f(i);i.addEventListener('error',function(){f(i)})});})();</script>`;

/** A full standalone HTML document for a page (used for thumbnails and version previews). */
export function previewDocument(project: Project, page: Page): string {
  const { style, responsive } = buildStyles(project, resolveForBrowser);
  const fonts = googleFontsUrl(collectFontFamilies(project));
  const body = renderElements(page.elements, { mode: 'preview', project, page, resolveAsset: resolveForBrowser, pageHref: (p) => pageFileName(p) });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${fonts ? `<link rel="stylesheet" href="${fonts}">` : ''}<style>${style}\n${responsive}\n[data-animate]{opacity:1!important;transform:none!important}html{scroll-behavior:auto}</style></head><body>${body}${FALLBACK_SCRIPT}</body></html>`;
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
