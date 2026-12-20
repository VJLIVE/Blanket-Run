# Corrected deployment runbook

**Status:** reviewed, not executed. Nothing in this runbook has been applied.

**Target:** `blanketrun.vijayguttula.com` (web) and
`api.blanketrun.vijayguttula.com` (API).

**Decision:** use **one AWS production environment** for the hackathon/interview
window. Do not stand up paid staging. Vercel + Render remain an optional free
preview, not part of the critical path.

**Region:** `ap-south-1` (Mumbai). The Terraform default and the plan workflow
are now aligned on Mumbai. There is no technical reason in this stack to stay on
`eu-west-2`. Amplify Hosting has an `ap-south-1` endpoint, and all other
resources support Mumbai.

**Cost:** ~$60–68/month before tax at zero traffic, ~$71–80 with 18% GST if your
AWS account is billed in India. Public IPv4 addresses are a real extra cost.
Classic Amplify Hosting is free for 12 months for eligible new accounts, then
usage-based. The $100 credit is roughly one month with a usable buffer, not a
comfortable two months.

---

## Approval gates

Do not run these without explicit approval:

- `terraform apply` - creates billable AWS resources
- `terraform destroy` - deletes the database and infrastructure
- `npx --yes tsx prisma/seed.ts` - deletes and recreates demo data
- `aws s3 rm` / `aws ecr batch-delete-image` - destructive cleanup
- deleting the Amplify app or Cloudflare records

The commands below are written for PowerShell on Windows.

---

## 0. Preflight

The repository is **not currently a Git repository**:

```text
fatal: not a git repository
```

Create the GitHub repository first. Terraform needs the `owner/name` slug for
the OIDC role, and Amplify needs the repo for builds.

Check tools:

```powershell
terraform version   # 1.10+
aws --version
docker --version
node --version      # 20+; 22 preferred
git --version
```

Check the AWS identity:

```powershell
aws sts get-caller-identity
```

Check the domain zone is active in Cloudflare and that `vijayguttula.com` uses
Cloudflare nameservers, or add the zone and update the registrar.

---

## 1. GitHub environment

Create an empty GitHub repository, for example:

```text
vijayguttula/blanket-run
```

Push the code to a `setup` branch first, so the production workflow does not run
before AWS/Amplify are configured:

```powershell
git init
git add .
git commit -m "Blanket Run"
git branch -M setup
git remote add origin https://github.com/vijayguttula/blanket-run.git
git push -u origin setup
```

Create the `production` GitHub environment. Add required reviewers if you want
a manual approval gate.

Do not merge to `main` until the production variables and Amplify app exist.

---

## 2. AWS budget before anything else

In AWS Billing:

- Confirm the credit balance and expiration date.
- Create a monthly budget of **$50**.
- Add alerts at 50%, 80%, and 100%.
- Enable Cost Anomaly Detection.
- Do not add a paid support plan.

Budget alerts do not stop resources. The only reliable stop is deletion.

---

## 3. Cloudflare and the API certificate

Set the API hostname:

```text
api.blanketrun.vijayguttula.com
```

Request an ACM certificate **in `ap-south-1`**:

```powershell
$region = "ap-south-1"
$cert = aws acm request-certificate `
  --domain-name "api.blanketrun.vijayguttula.com" `
  --validation-method DNS `
  --region $region `
  --query CertificateArn `
  --output text

$cert
aws acm describe-certificate `
  --certificate-arn $cert `
  --region $region `
  --query "Certificate.DomainValidationOptions[0].ResourceRecord"
```

Add the returned CNAME in Cloudflare with **Proxy: DNS only**. Wait for the
certificate to reach **Issued**. Do not continue to Terraform while it is
pending.

Because the region has changed, the certificate **must** be requested in
Mumbai. An ACM ARN from London will not work with the Mumbai ALB.

---

## 4. Terraform state bucket

Use the same region as the deployment:

```powershell
$account = aws sts get-caller-identity --query Account --output text
$bucket = "blanket-run-tfstate-$account"
$region = "ap-south-1"

aws s3api create-bucket `
  --bucket $bucket `
  --region $region `
  --create-bucket-configuration LocationConstraint=$region

aws s3api put-public-access-block `
  --bucket $bucket `
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

aws s3api put-bucket-versioning `
  --bucket $bucket `
  --versioning-configuration Status=Enabled

aws s3api put-bucket-encryption `
  --bucket $bucket `
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
```

The state bucket is outside the Terraform stack and remains after destroy.

---

## 5. Terraform variables

Create `infra/terraform/terraform.tfvars` (ignored by Git):

```hcl
aws_region    = "ap-south-1"
project_name  = "blanket-run"
environment   = "prod"

acm_certificate_arn = "arn:aws:acm:ap-south-1:..."
public_api_url      = "https://api.blanketrun.vijayguttula.com"
web_origin          = "https://blanketrun.vijayguttula.com"
github_repository   = "vijayguttula/blanket-run"

create_github_oidc_provider = true

# Temporary demo profile:
enable_deletion_protection = false
db_skip_final_snapshot     = true
```

Generate secrets in the current shell:

```powershell
$env:TF_VAR_db_password = node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
$env:TF_VAR_jwt_access_secret = node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Save them. Do not regenerate after applying.

### Region alignment (fixed)

`infra/terraform/variables.tf` now defaults `aws_region` to `ap-south-1`, and
`terraform-plan.yml` now passes `TF_VAR_aws_region: ${{ vars.AWS_REGION }}`. The
plan workflow still expects a separately bootstrapped `TERRAFORM_PLAN_ROLE_ARN`;
that role is not created by this Terraform. For this launch, a local plan is
still the simplest path.

---

## 6. Plan - approval gate

```powershell
cd infra/terraform

terraform init `
  -backend-config="bucket=$bucket" `
  -backend-config="key=blanket-run/prod/terraform.tfstate" `
  -backend-config="region=ap-south-1" `
  -backend-config="encrypt=true" `
  -backend-config="use_lockfile=true"

terraform fmt -check
terraform validate
terraform plan -out=tfplan
```

Check the plan for:

- region `ap-south-1`
- no NAT Gateway
- one Fargate task
- `db.t4g.micro`
- single-AZ RDS
- 20 GB storage
- deletion protection off for this demo
- final snapshot skipped for this demo

**Do not apply yet.**

---

## 7. Apply - approval gate

```powershell
terraform apply tfplan
terraform output
```

Expected outputs:

- `alb_dns_name`
- `ecr_repository_url`
- `ecs_cluster_name`
- `ecs_service_name`
- `api_task_definition_family`
- `migration_task_definition_family`
- `public_subnet_ids`
- `api_security_group_id`
- `github_deploy_role_arn`
- `uploads_bucket`

The ECS service may start before an image exists and fail to pull. That is
expected until the deploy workflow registers the first SHA-pinned task
definition.

---

## 8. Deploy the API through GitHub Actions

**Do not push a mutable `latest` tag.** ECR is now immutable, and the API
service must run a task definition pinned to the Git SHA.

The production workflow now:

1. builds and pushes `$ECR_REPOSITORY:$GITHUB_SHA`;
2. registers a new API task-definition revision pinned to that SHA;
3. registers a new migration task-definition revision pinned to that SHA;
4. runs the migration task as a one-off Fargate task;
5. fails the deployment if the migration task exits non-zero;
6. updates the API service to the SHA-pinned task definition;
7. waits for the API health check;
8. triggers classic Amplify and checks the web URL.

Configure the GitHub variables in section 12 first, and create the classic
Amplify app in section 10. Then merge/push `main` or run **Deploy production**
manually.

The initial Terraform task definitions use the `bootstrap` placeholder tag and
cannot start. That is intentional: the first CI deploy registers the real
SHA-pinned revision.

The service has `ignore_changes = [task_definition]`, so later Terraform plans
won't revert a CI deployment to the bootstrap revision.

### Manual fallback

Do not manually push `latest`. If GitHub Actions is unavailable, use the same
steps from the workflow with a specific SHA and the jq task-definition
registration commands in `.github/workflows/deploy-production.yml`. The
migration task must run before the service update.

The Docker build context is `apps/api`, not the repository root.

---

## 9. Seed - approval gate and destructive

The production image runs `npm ci --omit=dev`; `tsx` is a dev dependency and is
not present in the runtime image. **`npm run db:seed` will fail in the
container.** Use `npx --yes tsx` explicitly.

Run a one-off ECS task from the AWS console:

- Cluster: `blanket-run-prod-cluster`
- Task definition: `blanket-run-prod-api`
- Launch type: Fargate
- VPC: the production VPC
- Subnets: the two public subnets
- Security group: `blanket-run-prod-api`
- Public IP: enabled

Container override:

```json
{
  "containerOverrides": [
    {
      "name": "api",
      "command": ["sh", "-c", "npx --yes tsx prisma/seed.ts"],
      "environment": [
        { "name": "SEED_ADMIN_EMAIL", "value": "you@example.org" },
        { "name": "SEED_ADMIN_PASSWORD", "value": "<unique password of 12+ characters>" }
      ]
    }
  ]
}
```

This deletes existing demo data and recreates it. Run it once, before sharing
the app. Never run it against data you want to keep.

### Administrator credentials

The seed script now:

- reads the administrator email from `SEED_ADMIN_EMAIL`;
- requires `SEED_ADMIN_PASSWORD` (12+ characters) when
  `NODE_ENV=production`;
- does **not** print production credentials to the task logs.

Set the password only in the one-off task override or a secret manager. Never
commit it and never put it in a Terraform variable. The other demo accounts
still use the README passwords, so keep the repository private or rotate those
accounts before a public launch. There is no password-reset flow.

### Migration execution

The API container no longer runs migrations at startup. The dedicated
`blanket-run-prod-migrate` task definition runs `npx prisma migrate deploy` as a
one-off Fargate task before the API service is updated. There are no down
migrations; recovery is a database restore or snapshot.

---

## 10. Classic Amplify Hosting (before the first workflow run)

The repository is configured for **classic AWS Amplify Hosting**:

- root `amplify.yml` with `appRoot: apps/web`
- `.github/workflows/deploy-production.yml` uses
  `aws amplify start-job`
- the IAM policy uses `amplify:StartJob`, `amplify:GetJob`,
  `amplify:GetBranch`, `amplify:GetApp`

Do **not** use the new 2026 “AWS Amplify” Gen3 flow (`amplifygen3`,
`amplify.jsonc`) unless you also change the workflow and IAM. Use the classic
**Amplify Hosting** console.

Create the app in **ap-south-1**:

- Repository: `vijayguttula/blanket-run`
- Branch: `main` (create/merge after configuration)
- App root: `apps/web`
- Framework: Next.js SSR / `WEB_COMPUTE`
- Build spec: the repository root `amplify.yml`
- Node: 22

Environment:

```text
BACKEND_URL=https://api.blanketrun.vijayguttula.com
NEXT_PUBLIC_API_BASE=/api/v1
NODE_ENV=production
```

Add `blanketrun.vijayguttula.com` as a custom domain. Add the Amplify
verification/CNAME to Cloudflare as **DNS only** first; after the certificate
is active, switch it to **Proxied**.

**Verified:** the root `amplify.yml` follows the documented classic Amplify
Next.js SSR pattern: `baseDirectory: .next`, `files: '**/*'`, and an
`applications.appRoot: apps/web` monorepo wrapper. It needs Node 22 in the
Amplify build image. The only unverified part is the first live build with the
classic Amplify app root setting; confirm it in the build log. If Amplify cannot
find the spec, set the app root to the repository root and let
`applications.appRoot: apps/web` select the app, or move the spec to
`apps/web/amplify.yml`. Do not change this blindly until the first build log
confirms it.

---

## 11. Cloudflare records

In the `vijayguttula.com` zone:

| Type | Name | Target | Proxy |
|---|---|---|---|
| CNAME | `api.blanketrun` | Terraform `alb_dns_name` | Proxied |
| CNAME | `blanketrun` | Amplify custom-domain target | DNS only until cert, then Proxied |
| CNAME | ACM validation record | ACM validation target | **DNS only** |

Cloudflare settings:

- SSL/TLS: **Full (strict)**
- Always Use HTTPS: on
- Minimum TLS: 1.2
- HSTS: only after both hostnames work
- Cache: bypass `api.blanketrun.vijayguttula.com/*`
- WAF: enable the free rules available to the plan
- Do not challenge `/api/v1/health`; GitHub Actions health checks go through
  Cloudflare
- Rate limiting: if the Cloudflare plan has it, apply it to
  `/api/v1/auth/login` and `/api/v1/auth/register`; otherwise app-level
  throttling is a follow-up

Check CAA records before ACM/Amplify certificates; an existing CAA can block
issuance.

---

## 12. GitHub production variables and workflow (before the first workflow run)

Variables:

```text
AWS_REGION=ap-south-1
ECR_REGISTRY=<ECR host only, not the full repository URL>
ECR_REPOSITORY=blanket-run-prod-api
ECS_CLUSTER=blanket-run-prod-cluster
ECS_SERVICE=blanket-run-prod-api
API_TASK_DEFINITION=blanket-run-prod-api
MIGRATION_TASK_DEFINITION=blanket-run-prod-migrate
PUBLIC_SUBNET_IDS=<Terraform public_subnet_ids, comma-separated>
API_SECURITY_GROUP_ID=<Terraform api_security_group_id>
PRODUCTION_API_URL=https://api.blanketrun.vijayguttula.com
PRODUCTION_API_HEALTH_URL=https://api.blanketrun.vijayguttula.com/api/v1/health
PRODUCTION_WEB_URL=https://blanketrun.vijayguttula.com
AMPLIFY_APP_ID=<classic Amplify app id>
AMPLIFY_BRANCH=main
```

Secret:

```text
AWS_DEPLOY_ROLE_ARN=<terraform output github_deploy_role_arn>
```

Merge the setup branch to `main` or run **Deploy production** manually. If the
workflow starts before Amplify/variables exist, stop it and rerun after setup.

Local plan/apply does not need the GitHub plan role. If you want the plan
workflow, set `TF_STATE_BUCKET`, `ACM_CERTIFICATE_ARN`, the TF secrets, and a
separately bootstrapped `TERRAFORM_PLAN_ROLE_ARN`. The region variable is now
passed correctly.

---

## 13. Frontend/API configuration check

These values must match exactly:

```text
Terraform public_api_url = https://api.blanketrun.vijayguttula.com
Terraform web_origin     = https://blanketrun.vijayguttula.com
CORS_ORIGIN              = https://blanketrun.vijayguttula.com
PUBLIC_API_URL           = https://api.blanketrun.vijayguttula.com
BACKEND_URL              = https://api.blanketrun.vijayguttula.com
NEXT_PUBLIC_API_BASE     = /api/v1
```

Rules:

- `BACKEND_URL` is an origin only. Do **not** append `/api/v1`; the Next rewrite
  already adds `/api`.
- `CORS_ORIGIN` is exact origin matching. No trailing slash. If you use
  `www`, include both origins comma-separated.
- `NEXT_PUBLIC_API_BASE` stays `/api/v1`; the browser calls the web origin, and
  Next proxies server-side. This keeps cookies first-party.
- `COOKIE_SECURE=true` and Cloudflare Full (strict).
- API responses must not be cached; Cloudflare must bypass `/api/*`.
- Amplify env changes require a rebuild.
- `trust proxy` is set to 1; with Cloudflare + ALB there are two proxy hops, so
  logged client IPs may be Cloudflare’s. If rate limiting is added later, read
  `CF-Connecting-IP` or configure trust correctly.

---

## 14. Smoke test

```powershell
curl.exe -fsS https://api.blanketrun.vijayguttula.com/api/v1/health
curl.exe -I https://blanketrun.vijayguttula.com
```

Then sign in and verify:

- all four role dashboards
- shelter request → admin/centre approval → confirm supplies
- volunteer takes delivery → collected → on the way → delivered
- public community totals and recent deliveries
- activity log and mobile layout

---

## 15. Rollback

- **Bad API deploy:** each successful workflow registers an immutable task
  definition revision pinned to a Git SHA. Roll back by selecting the previous
  good revision:

```powershell
aws ecs list-task-definitions `
  --family-prefix blanket-run-prod-api `
  --status ACTIVE `
  --sort DESC

aws ecs update-service `
  --cluster blanket-run-prod-cluster `
  --service blanket-run-prod-api `
  --task-definition blanket-run-prod-api:<previous-revision>
aws ecs wait services-stable `
  --cluster blanket-run-prod-cluster `
  --services blanket-run-prod-api
```

- **Migration compatibility:** migrations are forward-only. A rollback to an
  older image is safe only if the new migration is backward-compatible. If it
  is not, restore the RDS snapshot/backup before running the older image. Do not
  run an old migration task against a newer schema.
- **RDS recovery:** with `db_skip_final_snapshot=true` there is no final snapshot
  on destroy; use the configured 7-day automated backups during the demo.
- **Amplify:** redeploy a previous successful build in the classic Amplify
  console.
- **DNS:** revert the Cloudflare record to the previous target.
- **Terraform:** state is in S3 with versioning. Do not edit state manually.
- **Rollout safety:** ECS circuit-breaker rollback is enabled, but verify that
  the previous task definition revision still exists and references a valid
  immutable image.

---

## 16. Destroy - approval gate

The Terraform module uses:

- `force_destroy = false` on the S3 uploads bucket
- `force_delete = false` on the ECR repository
- deletion protection defaults that must be false for a temporary demo

Therefore `terraform destroy` will fail unless you first remove images/objects
and use the demo flags.

```powershell
# DESTRUCTIVE - explicit approval required
aws ecr list-images `
  --repository-name blanket-run-prod-api `
  --query 'imageIds' `
  --output json > ecr-images.json

aws ecr batch-delete-image `
  --repository-name blanket-run-prod-api `
  --image-ids file://ecr-images.json

aws s3 rm s3://<uploads-bucket> --recursive

cd infra/terraform
terraform destroy
```

Also delete the classic Amplify app/custom domain and unused Cloudflare records.
The Terraform state bucket remains and costs effectively nothing.

If the AWS stack is not ready before Tuesday, use the free Render/Vercel staging
path in `README.md` for the demo instead of spending the credits on a rushed
production launch. That path has its own caveats: free Render services sleep and
free PostgreSQL is time-limited.

---

## 17. Lower-cost AWS alternative (investigated, not implemented)

The current stack is already lean: no NAT Gateway, one Fargate task, single-AZ
RDS, 20 GB gp3, no Performance Insights. The biggest avoidable fixed cost is the
ALB plus its public IPv4 addresses: roughly **$25–31/month**.

A materially cheaper variant that still preserves the core demonstration:

**Cloudflare Tunnel → ECS Fargate → RDS**

- Keep ECS Fargate, RDS, ECR, S3, SSM and the concurrency behaviour.
- Remove the ALB, its two public IPv4 addresses and the ACM certificate.
- Run `cloudflared` as a sidecar in the Fargate task, with a tunnel token stored
  in SSM/Secrets Manager.
- Publish `api.blanketrun.vijayguttula.com` through the Cloudflare Tunnel.
- Keep the API task in a public subnet for image/SSM egress, but remove inbound
  access on port 4000; the tunnel is outbound-only.
- Estimated AWS total: **~$35–45/month before tax**, saving roughly $25–30.
- Trade-off: no ALB, no AWS-managed TLS termination at the origin, and a more
  complex ECS task definition/tunnel token setup. Cloudflare becomes the only
  public ingress path.

A second option is a single Lightsail/EC2 instance running the API container plus
RDS or a same-instance PostgreSQL. That can reach **$15–30/month**, but it
abandons ECS/ALB managed services and weakens the production architecture story.
It is not recommended for this interview unless the AWS credit is the hard
constraint.

Recommendation: keep the ALB/ECS/RDS stack for the Tuesday interview because it
is already implemented, tested and Terraform-managed. If you need a second month
under $100, implement the Cloudflare Tunnel variant as a separate Terraform
profile rather than improvising it during the interview week.
