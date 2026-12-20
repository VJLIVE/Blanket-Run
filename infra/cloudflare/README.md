# Cloudflare configuration

Cloudflare is configured manually for DNS, edge TLS and WAF. Staging can use the
same zone with `staging-api` / `staging-app` hostnames.

## DNS records

| Type | Name | Target | Proxy |
| --- | --- | --- | --- |
| CNAME | `app` | Amplify custom domain (e.g. `xxxx.amplifyapp.com`) | Proxied |
| CNAME | `api` | Terraform `alb_dns_name` output | Proxied |
| CNAME | ACM validation record | value from ACM | **DNS only** during validation |
| CNAME | `staging-app` | Vercel project domain | Proxied |
| CNAME | `staging-api` | Render service hostname | Proxied |

`app` / `api` can also be apex records with CNAME flattening if you prefer.

## TLS

- SSL/TLS mode: **Full (strict)**.
- Minimum TLS version: 1.2 (TLS 1.3 preferred).
- Always Use HTTPS: on.
- Automatic HTTPS Rewrites: on.
- HSTS: enable only after confirming every subdomain is HTTPS-ready.
- The ALB uses the ACM certificate; no Cloudflare Origin CA certificate is needed.

## Edge security

1. Enable the Cloudflare managed WAF ruleset.
2. Add a rate-limit rule on `POST /api/v1/auth/login` and
   `POST /api/v1/auth/register` (for example, 20 requests per minute per IP with a
   managed challenge). Do not rate-limit `GET /api/v1/health`.
3. Enable Bot Fight Mode if it does not interfere with GitHub Actions/Vercel.
4. Keep direct ALB access closed. Terraform refreshes the ALB allow-list from
   Cloudflare's maintained
   [published IP API](https://api.cloudflare.com/client/v4/ips) before plans.
   Refresh it before every manual plan/apply and apply the updated rules when
   Cloudflare changes its ranges. This prevents a hardcoded IP list from going
   stale; the WAF and rate-limit rules below still need to be enabled manually.
5. Cache rules:
   - Bypass cache for `api.<domain>/*` so authenticated responses and cookies are
     never cached.
   - Let Next.js/Vercel/Amplify manage page caching; do not add an edge cache in
     front of the web app for the MVP.
6. Enable DNSSEC and set a CAA record allowing `amazon.com`, `amazonaws.com`,
   `letsencrypt.org`, and `pki.goog` if you use those CAs.

## Staging and production isolation

- Use separate hostnames, Render/Vercel projects, environment variables and
  databases for staging.
- Staging frontend deployments must use Vercel's Preview target, not Production.
- Production AWS resources never share credentials with staging.
- Cloudflare access rules may apply globally; keep the login rate limit per host
  so staging testing cannot lock out production.
