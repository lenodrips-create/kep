/** True when built for static hosting (GitHub Pages): no server, data lives in the browser. */
export const STATIC = import.meta.env.VITE_KEP_STATIC === '1';

export class ApiError extends Error {
  constructor(message: string, public status: number, public details?: any) {
    super(message);
  }
}
