const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

function normalizeApiBase(value: string): string {
  const withoutTrailingSlash = value.replace(/\/+$/, '');

  if (!/^https?:\/\//i.test(withoutTrailingSlash)) {
    throw new Error(
      'NEXT_PUBLIC_API_URL must be an absolute http(s) URL, for example https://api.example.com.',
    );
  }

  return /\/api\/v1$/i.test(withoutTrailingSlash)
    ? withoutTrailingSlash
    : `${withoutTrailingSlash}/api/v1`;
}

function resolveApiBase(): string {
  if (configuredApiUrl) {
    return normalizeApiBase(configuredApiUrl);
  }

  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:4000/api/v1';
  }

  throw new Error(
    'NEXT_PUBLIC_API_URL is required for staging and production builds. Set it to the public API origin.',
  );
}

export const API_BASE = resolveApiBase();
