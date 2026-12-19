import { randomBytes } from 'crypto';

export function generateReference(prefix: 'REQ' | 'DEL'): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}
