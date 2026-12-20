import type { PublicSummary } from './types';
import { API_BASE } from './api-config';

let cached: Promise<PublicSummary> | null = null;

export function getPublicSummary(): Promise<PublicSummary> {
  if (!cached) {
    cached = fetch(`${API_BASE}/public/summary`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Public summary unavailable (${response.status})`);
        }
        const payload = (await response.json()) as { data: PublicSummary };
        return payload.data;
      })
      .catch((error) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}
