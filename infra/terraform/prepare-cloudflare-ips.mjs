import { isIP } from 'node:net';
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const endpoint = 'https://api.cloudflare.com/client/v4/ips';
const response = await fetch(endpoint, {
  headers: { accept: 'application/json' },
  signal: AbortSignal.timeout(15000),
});

if (!response.ok) {
  throw new Error(`Cloudflare IP range request failed with HTTP ${response.status}`);
}

const payload = await response.json();
if (
  payload.success !== true ||
  !Array.isArray(payload.result?.ipv4_cidrs) ||
  !Array.isArray(payload.result?.ipv6_cidrs)
) {
  throw new Error('Cloudflare IP range response did not contain valid IPv4 and IPv6 lists');
}

function validateRanges(ranges, family) {
  if (ranges.length === 0) {
    throw new Error(`Cloudflare returned an empty IPv${family} range list`);
  }

  const maximumPrefix = family === 4 ? 32 : 128;
  const uniqueRanges = new Set();
  for (const range of ranges) {
    if (typeof range !== 'string') {
      throw new Error(`Cloudflare returned a non-string IPv${family} range`);
    }

    const [address, prefix, ...extra] = range.split('/');
    const prefixLength = Number(prefix);
    if (
      extra.length > 0 ||
      isIP(address) !== family ||
      !/^\d+$/.test(prefix ?? '') ||
      prefixLength < 1 ||
      prefixLength > maximumPrefix
    ) {
      throw new Error(`Cloudflare returned an invalid IPv${family} range`);
    }

    uniqueRanges.add(range);
  }

  return [...uniqueRanges].sort();
}

const cloudflareIpv4Cidrs = validateRanges(payload.result.ipv4_cidrs, 4);
const cloudflareIpv6Cidrs = validateRanges(payload.result.ipv6_cidrs, 6);
const outputPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  'cloudflare.auto.tfvars.json',
);

await writeFile(
  outputPath,
  `${JSON.stringify({
    cloudflare_ipv4_cidrs: cloudflareIpv4Cidrs,
    cloudflare_ipv6_cidrs: cloudflareIpv6Cidrs,
  }, null, 2)}\n`,
  { encoding: 'utf8', mode: 0o600 },
);

console.log(
  `Refreshed Cloudflare origin ranges (${cloudflareIpv4Cidrs.length} IPv4, ${cloudflareIpv6Cidrs.length} IPv6).`,
);
