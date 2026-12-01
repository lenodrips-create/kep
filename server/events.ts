import type { Response } from 'express';

export interface ProjectEvent {
  type: 'project.updated' | 'project.deleted' | 'assets.updated' | 'versions.updated';
  projectId: string;
  revision?: number;
  source?: string;
  label?: string;
  clientId?: string;
}

/** Server-sent events hub: the editor subscribes per project and reloads when Claude/MCP changes it. */
class EventHub {
  private subs = new Map<string, Set<Response>>();

  subscribe(projectId: string, res: Response): () => void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`retry: 3000\n\n`);
    let set = this.subs.get(projectId);
    if (!set) this.subs.set(projectId, (set = new Set()));
    set.add(res);
    const ping = setInterval(() => res.write(`: ping\n\n`), 25000);
    return () => {
      clearInterval(ping);
      set!.delete(res);
    };
  }

  emit(event: ProjectEvent): void {
    const set = this.subs.get(event.projectId);
    if (!set) return;
    const payload = `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
    for (const res of set) res.write(payload);
  }
}

export const events = new EventHub();
