import type { NextFunction, Request, Response } from 'express';
import type { ApiTokenInfo } from '../shared/types';
import type { Store } from './store';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      token?: ApiTokenInfo;
    }
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function allowedHosts(): Set<string> {
  const extra = (process.env.KEP_ALLOWED_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return new Set([...LOCAL_HOSTS, ...extra]);
}

function hostname(hostHeader: string | undefined): string {
  if (!hostHeader) return '';
  const h = hostHeader.toLowerCase();
  if (h.startsWith('[')) return h.slice(0, h.indexOf(']') + 1);
  return h.split(':')[0];
}

/**
 * The editor UI API is meant for the person running Kep on their own machine.
 * Block DNS-rebinding (unexpected Host) and cross-site requests (foreign Origin).
 */
export function localOnly(req: Request, res: Response, next: NextFunction): void {
  const allowed = allowedHosts();
  const host = hostname(req.headers.host);
  if (!allowed.has(host)) {
    res.status(403).json({ error: `Host "${host}" is not allowed. Set KEP_ALLOWED_HOSTS to permit it.` });
    return;
  }
  const origin = req.headers.origin;
  if (origin && origin !== 'null') {
    try {
      const o = new URL(origin);
      if (!allowed.has(o.hostname.toLowerCase()) && !allowed.has(`[${o.hostname}]`)) {
        res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid Origin header.' });
      return;
    }
  }
  next();
}

/** Bearer-token auth for the external API and MCP endpoint. */
export function bearerAuth(store: Store) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization || '';
    const m = /^Bearer\s+(\S+)$/i.exec(header);
    const token = m ? store.verifyToken(m[1]) : null;
    if (!token) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="kep"');
      res.status(401).json({ error: 'Missing or invalid API token. Create one in Kep → Claude & API and send it as "Authorization: Bearer kep_…".' });
      return;
    }
    req.token = token;
    next();
  };
}
