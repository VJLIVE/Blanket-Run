# Blanket Run

Blanket Run is a winter relief coordination platform for collection centres, shelters,
volunteers and administrators. It keeps available stock, shelter demand and delivery
handoffs in one auditable system, and resolves concurrent actions in PostgreSQL rather
than trusting browser-side checks.

The MVP is implemented end-to-end: Next.js web app, NestJS REST API, PostgreSQL with
Prisma migrations and seed data, automated authorization/inventory/concurrency tests,
staging deployment configuration, and production Terraform plus CI/CD.

> **Status:** working and tested locally against PostgreSQL. Staging deployment files
> and production infrastructure are prepared but **not provisioned** - deploying or
> applying Terraform requires your cloud accounts and (for production) plan approval.

---

## 1. The problem

Winter relief breaks down at interfaces:

- A centre publishes stock that a shelter cannot see in time.
- Two volunteers claim the same run; one arrives to find the blankets gone.
- A shelter submits a request, stock is promised twice, and nobody knows what is
  actually on the way.
- Administrators cannot answer basic questions: what is available, what is pending,
  what is in transit, and who is responsible?

Blanket Run makes those interfaces explicit:

| Role | What they do |
| --- | --- |
| **Collection centre** | Add supplies, review demand, confirm supplies for approved requests, prepare pickups. |
| **Shelter or community group** | Browse available supplies, ask for multiple items, follow confirmation and deliveries. |
| **Volunteer** | Take one delivery at a time, mark collection, transit and delivery, review personal history. |
| **Administrator** | Manage people and places, review requests, confirm supplies across centres, monitor supplies, deliveries and activity. |

Core inventory invariant:

```
available = totalQuantity - reservedQuantity ≥ 0
```

Reservation happens only when a request is allocated. Fulfilment deducts both total and
reserved stock; cancellation releases the reservation. Every transition is recorded with
a timestamp and the responsible user.

---

## 2. Architecture

```mermaid
flowchart TB
  Browser[Browser / mobile] -->|HTTPS| Web[Next.js App Router<br/>Vercel staging · Amplify prod]
  Web -->|same-origin /api/* proxy| API[NestJS REST API<br/>Render staging · ECS Fargate prod]
  API --> Prisma[Prisma ORM]
  Prisma --> PG[(PostgreSQL 16<br/>Render / RDS)]
  API --> Storage[Storage abstraction]
  Storage --> Local[Local disk in dev]
  Storage --> S3[Amazon S3 in prod]
  API --> Audit[(Audit log + delivery events)]
  CF[Cloudflare DNS · TLS · WAF] -. edge .-> Web
  CF -. edge .-> API
  CI[GitHub Actions] -->|PR: lint/test/build| Repo[(Repository)]
  CI -->|develop| Render
  CI -->|develop| Vercel
  CI -->|main · OIDC| ECR[ECR] --> ECS[ECS Fargate + ALB]
  CI -->|main| Amplify
```

The web app calls `/api/v1/*` on its own origin. Next.js rewrites that path to the API
(`BACKEND_URL`), which keeps auth cookies first-party and avoids exposing tokens to
client JavaScript. The API also accepts `Authorization: Bearer <access token>` for
Swagger and API clients.

### Technology choices

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | Next.js 15 App Router, TypeScript, Tailwind CSS | Server-capable routing, small client bundles, predictable deployment on Vercel/Amplify |
| Backend | NestJS 11, TypeScript | Explicit modules, DI, guards, DTO validation, Swagger generation |
| Database | PostgreSQL 16 | Row locks, `SELECT … FOR UPDATE`, check constraints, transactions |
| ORM | Prisma 6 | Typed schema, migrations, interactive transactions and raw SQL for locking |
| Auth | Access JWT (15 min) + rotating opaque refresh session in an httpOnly cookie | Short-lived bearer tokens, server-side revocation, no refresh token in JS |
| Storage | Interface with local and S3 drivers | Local development, S3 in production |
| CI/CD | GitHub Actions + AWS OIDC | No long-lived AWS access keys |

### Repository layout

```
apps/
  api/                 NestJS API
    prisma/
      schema.prisma    Data model
      migrations/      SQL migrations, including invariant CHECK constraints
      seed.ts          Realistic demo data
    src/
      auth/ users/ organisations/ inventory/ requests/ allocations/
      deliveries/ volunteers/ dashboard/ admin/ audit/ storage/
      public-summary/ common/ guards/ filters/ interceptors/ prisma/ config/
    test/              API integration + concurrency tests
    scripts/           OpenAPI export
  web/                 Next.js App Router UI
    src/app/           Landing, auth, role dashboards and workflows
    src/components/    UI primitives and feature components
    src/lib/           API client, types, formatting, status tones
    src/styles/        CSS design tokens consumed by Tailwind
docs/openapi.json      Committed OpenAPI specification
.commandcode/design/   Design system specification and visual preview
infra/
  terraform/           Production AWS infrastructure
  cloudflare/          DNS/TLS/WAF runbook
.github/workflows/     CI, staging, production, Terraform plan
render.yaml            Staging Render blueprint
amplify.yml            Amplify build specification
```

### Frontend design language

The interface direction is **Help, made human**: warm bone surfaces, ink type, square
controls, a vermilion stamp for action and risk, and documentary photography. Public
pages explain the work in one screen; the signed-in workspace stays table-first but uses
plain, task-led language.

- The homepage has one message, three participation paths (“I need supplies”, “I have
  supplies”, “I want to volunteer”), a three-step explanation, real community activity
  and one closing action.
- Role dashboards show the next task rather than a grid of charts. Tables recompose into
  stacked records on mobile; the page itself never scrolls horizontally.
- Public impact figures come only from `GET /api/v1/public/summary`. If the endpoint is
  unavailable the landing page says so rather than inventing data.
- Photography is local, credited and licensed: volunteers sorting clothing (U.S. Navy,
  public domain) and winter clothing and blankets (Kim Siever, CC0). See
  [ATTRIBUTION.md](ATTRIBUTION.md).
- Tokens: `apps/web/src/styles/tokens.css`, consumed by `apps/web/tailwind.config.js`.
- Type: Fraunces for public titles and the wordmark; Archivo for product headings,
  navigation, labels, tables and controls.
- Design system: `[design-system.md](.commandcode/design/design-system.md)` and
  `[design-system.html](.commandcode/design/design-system.html)`. It avoids rounded card
  grids, gradients, glass effects, shadows, pill controls and technical system language
  in front of ordinary users.

---

## 3. Local development

### Prerequisites

- Node.js 22+ and npm 10+
- Docker Desktop (or any PostgreSQL 16 instance)
- No AWS/Render/Vercel account needed for local development

### Setup

```bash
# 1. Install root tooling and both apps
npm install
npm run install:all

# 2. Start PostgreSQL (mapped to 5433 to avoid clashing with a local install)
npm run db:up

# 3. Create environment files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
# Edit JWT_ACCESS_SECRET if you like; the example local value is not production-safe.

# 4. Apply migrations and seed demo data
npm run db:deploy
npm run db:seed

# 5. Run API (:4000) and web (:3000)
npm run dev
```

On Windows PowerShell, create the env files with:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
```

`npm run db:migrate` is available when you are creating a new migration; use
`db:deploy` for an existing checkout so the command never prompts.

| URL | What |
| --- | --- |
| http://localhost:3000 | Web application |
| http://localhost:4000/api/v1/health | API health/readiness |
| http://localhost:4000/docs | Swagger UI |
| http://localhost:4000/docs-json | OpenAPI JSON |

The compose file creates `blanket_run` and `blanket_run_test`. If you already had a
PostgreSQL volume from an older compose file and the test database is missing:

```bash
docker exec -e PGPASSWORD=blanket blanket-run-db \
  psql -U blanket -d blanket_run -c "CREATE DATABASE blanket_run_test;"
```

To use another PostgreSQL, change `DATABASE_URL` / `TEST_DATABASE_URL` in
`apps/api/.env`. The default compose password is for local development only.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@blanketrun.org` | `Admin123!` |
| Collection centre (Northside) | `north@blanketrun.org` | `Centre123!` |
| Collection centre (Riverside) | `riverside@blanketrun.org` | `Centre123!` |
| Shelter (Harbour Light) | `harbour@blanketrun.org` | `Shelter123!` |
| Shelter (Oakfield) | `oakfield@blanketrun.org` | `Shelter123!` |
| Volunteer | `maya@blanketrun.org` | `Volunteer123!` |
| Volunteer | `tom@blanketrun.org` | `Volunteer123!` |
| Volunteer | `aisha@blanketrun.org` | `Volunteer123!` |

The seed creates two centres with stock, two shelters, requests in every status, four
delivery tasks across available/claimed/in-transit/delivered, and audit history.
These credentials are for local/demo data only. Production seeding requires a
unique `SEED_ADMIN_PASSWORD` and does not print it to the task logs.

### Useful commands

```bash
npm run build            # build API and web
npm run lint             # lint both apps
npm run typecheck        # TypeScript checks for both apps
npm run test             # API unit tests + API integration/concurrency tests
npm run db:deploy        # apply committed migrations non-interactively
npm run db:seed          # reset demo data
npm run db:reset         # drop, migrate and reseed the dev database
```

API-only:

```bash
cd apps/api
npm test                 # unit tests
npm run test:e2e         # integration + concurrency tests (real PostgreSQL)
npm run openapi:export   # rebuild and write docs/openapi.json
```

---

## 4. Data model

```mermaid
erDiagram
  Organisation ||--o{ User : employs
  Organisation ||--o{ InventoryItem : holds
  Organisation ||--o{ Request : submits
  Organisation ||--o{ Allocation : supplies
  User ||--o{ Request : requests
  Request ||--|{ RequestItem : contains
  Request ||--o{ Allocation : receives
  RequestItem ||--o{ Allocation : fulfils
  InventoryItem ||--o{ Allocation : sources
  Allocation ||--|| Delivery : generates
  Delivery ||--o{ DeliveryEvent : records
  User ||--o{ Delivery : claims
  User ||--o{ Session : authenticates
  User ||--o{ AuditLog : acts
```

Key invariants enforced in SQL (not only in services):

- `InventoryItem`: `reservedQuantity >= 0`, `totalQuantity >= 0`,
  `reservedQuantity <= totalQuantity`
- `RequestItem`: `quantity > 0`, `0 <= allocatedQuantity <= quantity`
- `Allocation`: `quantity > 0`
- `Delivery`: statuses `CLAIMED/PICKED_UP/IN_TRANSIT/DELIVERED` require `claimedById`;
  `DELIVERED` requires `deliveredAt`; `CANCELLED` requires `cancelledAt`
- `Request`: `FULFILLED` requires `fulfilledAt`

Reference numbers (`REQ-2026-AB12CD`, `DEL-2026-...`) are unique.

### Statuses

- Request: `PENDING → APPROVED/REJECTED`; `APPROVED → ALLOCATED`; `ALLOCATED → FULFILLED`
  when all active deliveries are delivered. Shelter cancellation is allowed only while
  `PENDING`/`APPROVED`.
- Delivery: `AVAILABLE → CLAIMED` (atomic claim), then `PICKED_UP → IN_TRANSIT →
  DELIVERED`. `CANCELLED` is allowed from any non-terminal state by an admin or the
  pickup centre. Cancellation releases reserved stock and reopens the request for
  reallocation.

---

## 5. Concurrency control

This is a core acceptance criterion, so it is implemented at the database boundary.

### Volunteer claim - exactly one winner

`POST /api/v1/deliveries/:id/claim` performs a single conditional update inside a
transaction:

```sql
UPDATE "Delivery"
SET status = 'CLAIMED', "claimedById" = $user, "claimedAt" = now()
WHERE id = $deliveryId AND status = 'AVAILABLE';
```

PostgreSQL serialises concurrent writers on the row. Exactly one update matches
`status = 'AVAILABLE'`; every other call updates zero rows and receives
**409 Conflict** with `DELIVERY_ALREADY_CLAIMED` and the current status. The claim event
and audit log are written in the same transaction. There are no in-memory locks.

### Allocation - no overselling

`POST /api/v1/allocations/request/:requestId` runs one interactive transaction:

1. `SELECT … FROM "Request" WHERE id = $1 FOR UPDATE` locks the request so two
   allocators cannot process the same request concurrently.
2. Loads outstanding request items.
3. Locks every relevant inventory row in deterministic `id` order
   (`FOR UPDATE OF i`) to prevent deadlocks and stale availability reads.
4. Rejects the whole attempt with **409 `INSUFFICIENT_STOCK`** and per-item shortages if
   any line cannot be filled.
5. Reserves each line with a second conditional update:
   `reservedQuantity = reservedQuantity + n WHERE reservedQuantity + n <= totalQuantity`.
6. Creates `Allocation` + `Delivery` + initial `AVAILABLE` event, increments
   `RequestItem.allocatedQuantity`, and marks the request `ALLOCATED`.
7. Any failure rolls back every reservation, allocation, delivery and event.

### Delivery completion and cancellation

- Delivered: decrements `totalQuantity` **and** `reservedQuantity` atomically, guarded by
  `reservedQuantity >= quantity`, then marks the request `FULFILLED` when no active
  delivery remains.
- Cancelled: decrements only `reservedQuantity`, marks the allocation released, reduces
  the allocated item quantity, and returns the request from `ALLOCATED` to `APPROVED`.
- Invalid or racing transitions are conditional updates on the expected previous status;
  zero rows means **409 `INVALID_STATUS_TRANSITION`**.

### Proven by tests

`apps/api/test/deliveries.e2e-spec.ts` fires **20 simultaneous claim requests from 10
volunteers** against one task and asserts exactly 1 success / 19 conflicts, one claim
event, and one claimed user. It then completes the run and asserts stock deduction and
request fulfilment.

`apps/api/test/requests-allocations.e2e-spec.ts` runs two concurrent allocations against
10 available units and asserts exactly one succeeds, one gets 409, and reserved stock is
8 with 2 left - never over-allocated. A rollback test asserts a failed allocation leaves
zero reservations, allocations and deliveries.

---

## 6. API

Base path: `/api/v1`. Successful responses use:

```json
{ "data": { }, "meta": { "pagination": { "page": 1, "limit": 20, "total": 43, "totalPages": 3 } } }
```

Errors use:

```json
{
  "error": { "code": "INSUFFICIENT_STOCK", "message": "…", "details": { "shortages": [] } },
  "meta": { "requestId": "…", "timestamp": "…", "path": "/api/v1/allocations/request/…" }
}
```

Validation errors return `400` with `code: "VALIDATION_ERROR"` and an array of messages.
Role violations return `403`; conflicts use `409`; missing resources use `404`.

### Endpoints

| Area | Method and path | Who |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | Public / authenticated |
| Users | `GET /users`, `POST /users`, `PATCH /users/:id` | Admin |
| Organisations | `GET /organisations`, `GET /organisations/:id`, `POST /organisations`, `PATCH /organisations/:id`, `PATCH /organisations/:id/logo`, `GET /organisations/:id/logo` | Scoped; admin create/status; logo public |
| Inventory | `GET /inventory`, `GET /inventory/:id`, `POST /inventory`, `PATCH /inventory/:id`, `DELETE /inventory/:id` | Read all; write admin/centre |
| Requests | `GET /requests`, `GET /requests/:id`, `POST /requests`, `POST /requests/:id/approve`, `POST /requests/:id/reject`, `POST /requests/:id/cancel` | Role-scoped |
| Allocations | `GET /allocations`, `POST /allocations/request/:requestId` | Admin/centre/shelter read; admin/centre allocate |
| Deliveries | `GET /deliveries`, `GET /deliveries/:id`, `POST /deliveries/:id/claim`, `POST /deliveries/:id/status` | Role-scoped |
| Volunteers | `GET /volunteers/me/deliveries`, `GET /volunteers/me/stats`, `GET /volunteers` | Volunteer / admin |
| Dashboard | `GET /dashboard` | Any authenticated role, role-specific payload |
| Public | `GET /public/summary` | Anonymous aggregate totals and recent completed handovers used by the landing ledger |
| Admin | `GET /admin/audit-logs` | Admin |
| Health | `GET /health`, `GET /health/live` | Public |

List endpoints support pagination and the filters shown in Swagger (status, priority,
item type, organisation, search, availability, active state). Inventory returns computed
`availableQuantity` and `isLowStock`.

Swagger UI is served at `/docs` in every environment. The committed specification is
[`docs/openapi.json`](docs/openapi.json); regenerate with `npm run openapi:export` in
`apps/api`.

---

## 7. Environment variables

### API (`apps/api/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | no | `development`, `test`, `production` |
| `API_PORT` | no | Default `4000` |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | yes | At least 32 characters; signs 15-minute access tokens |
| `ACCESS_TOKEN_TTL_MINUTES` | no | Default `15` |
| `REFRESH_TOKEN_TTL_DAYS` | no | Default `7` |
| `COOKIE_SECURE` | no | `true` in staging/production (browser is served over HTTPS) |
| `CORS_ORIGIN` | no | Comma-separated allowed web origins |
| `PUBLIC_API_URL` | no | Public API base URL |
| `STORAGE_DRIVER` | no | `local` (dev) or `s3` (prod) |
| `UPLOAD_DIR` | no | Local disk path when `STORAGE_DRIVER=local` |
| `S3_BUCKET` / `S3_REGION` | prod | Bucket and region |
| `S3_ENDPOINT` | no | For S3-compatible providers; empty on AWS |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | no | Leave empty on ECS to use the task role |
| `LOG_LEVEL` | no | Pino log level, default `info` |
| `SEED_ADMIN_EMAIL` | seed only | Administrator email used by `prisma/seed.ts`; defaults to the demo email outside production |
| `SEED_ADMIN_PASSWORD` | seed only | Required in production, at least 12 characters; never commit it |

`TEST_DATABASE_URL` is used by the test suite and CI only.

### Web (`apps/web/.env.local`)

| Variable | Purpose |
| --- | --- |
| `BACKEND_URL` | Server-side API origin used by the Next.js `/api/:path*` rewrite |
| `NEXT_PUBLIC_API_BASE` | Client API base, default `/api/v1` |

Never commit real secrets. The only committed values are local examples.

---

## 8. Testing

```bash
npm test                             # everything (API unit + e2e)
cd apps/api && npm test              # unit: delivery state machine, availability maths
cd apps/api && npm run test:e2e      # real PostgreSQL integration tests
npm run lint && npm run typecheck    # both apps
cd apps/web && npm run build         # production build
```

Coverage includes:

- Registration, org onboarding, login, refresh rotation, logout, inactive accounts.
- Backend RBAC (volunteer forbidden from admin/centre/shelter write endpoints).
- Inventory validation, computed availability, database check constraints, delete guards.
- Request lifecycle, approval/rejection rules, cancellation.
- Full approve → allocate → claim → pick up → transit → deliver → fulfilled workflow.
- Allocation rollback when stock is insufficient.
- **Concurrent claims** and **concurrent allocations** (see §5).
- 409 conflict shapes, validation errors, cross-organisation access checks.

E2E tests use a dedicated `blanket_run_test` database, apply migrations in a Jest
global setup, and truncate between tests. CI runs the same suite against a PostgreSQL 16
service.

---

## 9. Deployment

Two fully isolated environments. Staging is branch-driven from `develop`; production
from `main`. Staging secrets never reach production resources.

| | Staging | Production |
| --- | --- | --- |
| Branch | `develop` | `main` |
| Web | Vercel | AWS Amplify Hosting (classic) |
| API | Render web service | ECS Fargate behind ALB |
| Database | Render PostgreSQL | RDS PostgreSQL |
| Storage | local disk (ephemeral; logos reset on redeploy) | S3 (private) |
| Secrets | Render environment | SSM SecureString + AWS OIDC |
| Deploy workflow | `deploy-staging.yml` | `deploy-production.yml` |

### Staging (Vercel + Render)

1. Push the repository to GitHub.
2. In Render, create a Blueprint from `render.yaml`. It provisions the API and a
   PostgreSQL instance. After the first deploy, set the `sync: false` values:
   - `CORS_ORIGIN` = Vercel staging URL
   - `PUBLIC_API_URL` = Render API URL
3. Create the Vercel project with root directory `apps/web`; set:
   - `BACKEND_URL` = `https://<render-service>.onrender.com`
   - `NEXT_PUBLIC_API_BASE` = `/api/v1`
4. Create the GitHub `staging` environment with:
   - secret `RENDER_DEPLOY_HOOK_URL`
   - secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
   - variables `STAGING_API_HEALTH_URL`, `STAGING_WEB_URL`
5. Merge to `develop`. The workflow validates, triggers Render, waits for
   `/api/v1/health`, deploys Vercel, then checks the web URL.

Render's free tiers spin down and free PostgreSQL has expiry limits, so use paid
instances for a demo that must stay warm. Migrations run via `prisma migrate deploy`
in the Render start command. Seed staging manually with `npm run db:seed` in a Render
shell after setting `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in the Render
environment. The production seed guard requires the password because
`NODE_ENV=production`.

### Production (AWS + Cloudflare)

Follow [`infra/terraform/README.md`](infra/terraform/README.md) and the corrected
[`docs/deployment-runbook.md`](docs/deployment-runbook.md). Summary:

1. Terraform provisions the Mumbai (`ap-south-1`) VPC, ALB, ECR, ECS Fargate, RDS,
   S3, IAM, SSM and logs.
2. **Review the plan and obtain approval before applying.** The `Terraform plan`
   workflow can produce and upload a plan without applying.
3. Cloudflare DNS/TLS/WAF follows [`infra/cloudflare/README.md`](infra/cloudflare/README.md).
4. Amplify hosts the Next.js app from `apps/web` on `main` with
   `BACKEND_URL=https://api.<domain>`.
5. Configure the production GitHub environment (with required reviewers) and the
   variables/secrets listed in the deployment runbook.
6. Merge to `main`. CI builds an immutable `$GITHUB_SHA` image, registers
   SHA-pinned API and migration task definitions, runs `prisma migrate deploy`
   as a one-off Fargate task, updates the ECS service, waits for the ALB health
   check, triggers Amplify, and checks the web URL. AWS authentication uses
   GitHub OIDC - no long-lived AWS keys.
7. Seed production only as a deliberate one-off task with a unique
   `SEED_ADMIN_PASSWORD`; never run the seed on live data.

### AWS services and purpose

| Service | Purpose | Cost-conscious choice |
| --- | --- | --- |
| VPC / subnets | Network isolation | No NAT gateway; tasks use public IPs behind a locked-down SG |
| ALB | HTTPS entry, health checks, TLS termination | One ALB shared by one service |
| ECR | Image registry | Immutable Git SHA tags, 15-image lifecycle policy, scan on push |
| ECS Fargate | Runs the API container | 0.25 vCPU / 0.5 GB, one task |
| RDS PostgreSQL | Production data | `db.t4g.micro`, 20 GB gp3, single AZ, 7-day backups |
| S3 | Logo storage | Private bucket, lifecycle cleanup, no public access |
| SSM Parameter Store | Secrets for ECS | Standard parameters; no per-secret charge |
| CloudWatch Logs | Structured API logs | 14-day retention |
| ACM | TLS certificate | Free |
| IAM + OIDC | Least-privilege runtime and CI | Short-lived credentials |
| Amplify | Next.js production hosting | Classic Amplify Hosting; free for 12 months for eligible accounts |

Estimated production baseline in Mumbai: **~$60–68/month before tax**
(ALB, two ALB public IPv4 addresses, one Fargate task + public IPv4, RDS, ECR,
S3, logs and data), plus about 18% GST if billed in India. Classic Amplify
Hosting is free for 12 months for eligible new accounts. Full breakdown is in
the corrected deployment runbook.

### CI/CD workflows

| Workflow | Trigger | Does |
| --- | --- | --- |
| `ci.yml` | Pull requests and manual runs | Calls reusable CI |
| `reusable-ci.yml` | Called | Installs both apps, lint, typecheck, unit + e2e tests, builds |
| `deploy-staging.yml` | Push to `develop` | CI → Render deploy hook → health → Vercel → web health |
| `deploy-production.yml` | Push to `main` | CI → SHA image → SHA-pinned task definitions → one-off migration → ECS deploy → API health → Amplify → web health |
| `terraform-plan.yml` | Manual | `fmt`, `init`, `validate`, `plan`; uploads plan, never applies |

Configure GitHub environment protection on `production`; deployment jobs wait for the
configured reviewers. Staging and production secrets live in separate GitHub
environments/scopes.

---

## 10. Security notes

- Passwords hashed with bcrypt (cost 12). Access tokens are short-lived JWTs; refresh
  tokens are opaque, hashed with SHA-256 at rest, revocable, and rotated on use.
- Cookies are `httpOnly`, `SameSite=Lax`, and `Secure` outside local HTTP.
- RBAC and organisation scoping are enforced in guards and services for every request.
  The frontend guard is only UX; the API rejects unauthorized actions.
- File uploads are limited to PNG/JPEG/WebP, 2 MB, validated on the server and stored
  privately (S3 in production). Logos are served through the API, not a public bucket.
- DTO whitelisting rejects unknown fields; all quantity paths are bounded and validated.
- Helmet, CORS allow-list, structured request logs with secrets redacted, and request IDs.
- Database check constraints protect invariants even if application logic regresses.
- Audit log records logins, registrations, approvals, allocations, claims, handovers,
  inventory and profile changes. No API exists to edit audit entries.
- Logout revokes the refresh session immediately; an already-issued access token remains
  valid until its 15-minute expiry by design.
- `npm audit` currently flags advisories in two build/deploy tool chains: Prisma's CLI
  config dependencies (`@prisma/config`, `deepmerge-ts`, `effect`) and the PostCSS copy
  bundled inside Next 15. Neither is part of the API request path; patches require a
  Prisma 7 and Next 16 major upgrade respectively. Track both upgrades before a public
  production launch. The application-level dependencies are otherwise free of reported
  high-severity advisories.

---

## 11. Operations

- `GET /api/v1/health` checks the database and returns uptime, version, environment.
  The ALB and Render both use it.
- `GET /api/v1/health/live` is a dependency-free liveness probe.
- Pino emits structured JSON in production with request IDs; the AllExceptions filter
  logs 5xx errors.
- Prisma migrations ship with the image but are **not run by the API container at
  startup**. CI registers a SHA-pinned migration task definition and runs
  `prisma migrate deploy` as a one-off Fargate task before updating the API
  service. There are no down migrations; rollback requires a compatible schema or
  a database restore.

---

## 12. Current limitations and sensible next steps

These are deliberately out of the MVP, not hidden behind placeholder buttons:

- No email/SMS notifications or digests. Users see state changes on refresh.
- No password reset, email verification or MFA.
- Staging logos live on ephemeral local disk; production uses S3.
- One Fargate task, single-AZ RDS; suitable for an MVP, not a high-availability SLA.
- No application-level rate limiting (Cloudflare WAF/rate limits are the suggested edge
  control; add `@nestjs/throttler` if exposing the API without an edge).
- No websockets/live push; dashboards refresh on demand.
- Cloudflare and Amplify are configured manually because they require account/OAuth
  setup; Terraform covers the AWS backend.
- Production infrastructure has not been provisioned. Apply only after reviewing the
  Terraform plan and obtaining approval.

Good next steps: notification adapters, password reset, S3 staging bucket, multi-AZ RDS,
one-off migration tasks, OpenTelemetry traces, and Playwright browser tests.

---

## 13. AI coding tools used

This project was built with **Command Code**, an agentic coding assistant powered by
Anthropic Claude models. AI assistance was used for architecture decisions, backend and
frontend implementation, Prisma schema/migrations, deployment configuration,
documentation, and test authoring. Correctness claims in this README were verified by
running the TypeScript checks, production builds, and the Jest unit/integration suites
against a real PostgreSQL instance, including the concurrent claim/allocation tests.
No mock backend or unverified "demo" endpoints are presented as working functionality.

---

## 14. License

MIT. See the repository for the full text if you intend to redistribute.
