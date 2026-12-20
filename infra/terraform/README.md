# Production infrastructure (AWS)

This directory contains the Terraform for the production environment. Nothing here
is applied automatically: generate a plan, review it, and apply with approval.

## What is provisioned

| Resource | Purpose |
| --- | --- |
| VPC, 2 public + 2 private subnets, internet gateway | Isolated network with no NAT gateway |
| Application Load Balancer + HTTPS listener | Public entry point for the API |
| Amazon ECS cluster, Fargate task/service | Runs the NestJS API container |
| Amazon ECS migration task definition | Runs `prisma migrate deploy` as a one-off task before each service deploy |
| Amazon ECR repository | Stores API images, scans on push, keeps 15 images |
| Amazon RDS for PostgreSQL (`db.t4g.micro`, gp3 20 GB, single AZ) | Production database in private subnets |
| Amazon S3 bucket | Private organisation logo storage |
| SSM SecureString parameters | `DATABASE_URL` and `JWT_ACCESS_SECRET` read by ECS |
| CloudWatch log group (14 day retention) | Structured API logs |
| IAM roles (API/migration execution and task roles, GitHub OIDC deploy) | Runtime access and scoped CI permissions |

No NAT gateway is created. Fargate tasks run in public subnets with a public IP so
they can pull images and reach SSM/S3; their security group accepts traffic only
from the ALB. RDS remains private. This avoids the ~$32/month NAT cost. The ALB
accepts HTTP/HTTPS only from CIDRs refreshed from Cloudflare's published IP API.

## Cost estimate (ap-south-1, approximate)

| Item | Monthly estimate |
| --- | --- |
| Application Load Balancer, 2 public IPv4, LCU | $25–31 |
| Fargate 0.25 vCPU / 0.5 GB, 1 task + public IPv4 | ~$13 |
| RDS `db.t4g.micro`, 20 GB gp3, single AZ, 7-day backups | ~$18 |
| ECR storage, S3, CloudWatch, data transfer | ~$3–6 |
| ACM certificate | Free |
| **AWS total before tax** | **~$60–68/month** |
| GST if billed in India | ~18% |
| **AWS total with GST** | **~$71–80/month** |

Additional costs outside the Terraform stack include Amplify Hosting, Cloudflare
plan usage, and the domain name. Public IPv4 addresses are charged separately
and are already included above. Verify current service pricing and AWS credit
eligibility in the account before relying on promotional credits.

## Prerequisites

- Terraform 1.10+ (S3 state locking uses `use_lockfile`).
- AWS credentials with permission to create the resources above.
- An ACM certificate for `api.<domain>` in the same region. Create it with DNS
  validation; add the validation CNAMEs in Cloudflare as **DNS only**.
- The production Amplify app and branch must exist before planning; set
  `amplify_app_id` and `amplify_branch` so the deploy role can be scoped to that
  app branch.
- A GitHub repository and the `owner/name` slug.
- An S3 bucket for Terraform state with versioning, encryption, public access
  blocking, TLS-only access, and restricted state-role permissions.

### Create the state bucket once

```bash
aws s3api create-bucket \
  --bucket <your-terraform-state-bucket> \
  --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1
aws s3api put-bucket-versioning \
  --bucket <your-terraform-state-bucket> \
  --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption \
  --bucket <your-terraform-state-bucket> \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws s3api put-bucket-public-access-block \
  --bucket <your-terraform-state-bucket> \
  --public-access-block-configuration \
  'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true'
```

For an existing bucket, apply the same controls before initializing Terraform.
Copy [state-bucket-policy.json.example](./state-bucket-policy.json.example),
replace its bucket/account/role placeholders, then apply it with
`aws s3api put-bucket-policy`. It denies non-TLS access and limits access to the
state and lock objects to the listed plan/apply roles and account root. Attach
the least-privilege identity policies in
[state-plan-access-policy.json.example](./state-plan-access-policy.json.example)
and [state-apply-access-policy.json.example](./state-apply-access-policy.json.example)
to those roles. The plan role still needs the AWS read permissions required to
refresh this stack; these examples only grant state-backend access. Keep the
example files' placeholders out of live policies until replaced with the exact
bucket and role ARNs.

## Plan (required before apply)

```bash
cd infra/terraform
node prepare-cloudflare-ips.mjs
terraform init \
  -backend-config="bucket=<your-terraform-state-bucket>" \
  -backend-config="key=blanket-run/prod/terraform.tfstate" \
  -backend-config="region=ap-south-1" \
  -backend-config="encrypt=true" \
  -backend-config="use_lockfile=true"

export TF_VAR_db_password='<strong database password>'
export TF_VAR_jwt_access_secret='<at-least-32-random-characters>'
export TF_VAR_acm_certificate_arn='arn:aws:acm:...'
export TF_VAR_public_api_url='https://api.example.org'
export TF_VAR_web_origin='https://app.example.org'
export TF_VAR_github_repository='your-org/blanket-run'
export TF_VAR_amplify_app_id='<existing-production-amplify-app-id>'
export TF_VAR_amplify_branch='main'

terraform plan
```

Refresh the Cloudflare IP ranges immediately before each plan/apply. The
Terraform plan workflow refreshes them automatically and prints the redacted
plan; it does not save or upload a plan binary. The local generated
`cloudflare.auto.tfvars.json` file is ignored by Git.

## Apply (only after approval)

```bash
terraform apply
```

Review the interactive plan again before confirming. Do not upload saved plan
files: they can contain sensitive values even when Terraform marks them
`sensitive`.

## After apply

1. In GitHub, configure the `production` environment to allow deployments only
   from `main` and require a reviewer. The workflow also skips its deploy job
   unless the selected ref is `main`.
   It builds an immutable image tagged with `$GITHUB_SHA`, registers SHA-pinned
   API and migration task definitions, runs `prisma migrate deploy` as a one-off
   Fargate task, updates the ECS service, waits for health, then triggers
   classic Amplify. The initial `bootstrap` task definitions are placeholders
   and will not start.
2. Create the Cloudflare records from `infra/cloudflare/README.md`.
3. Confirm `https://api.<domain>/api/v1/health` returns 200.
4. Complete configuration of the existing **classic** AWS Amplify Hosting app
   (manual, because it requires a GitHub OAuth token), not the new Amplify Gen3
   flow:
   - Connect the repository, branch `main`, app root `apps/web`.
   - Framework: Next.js SSR / `WEB_COMPUTE`.
   - Build spec: root `amplify.yml` (`baseDirectory: .next`).
   - Node: 22.
   - Environment: `BACKEND_URL=https://api.<domain>` and
     `NEXT_PUBLIC_API_BASE=/api/v1`.
   - Add the custom domain and create the Cloudflare CNAME as DNS-only until the
     Amplify certificate is active.
5. Put the following GitHub repository variables and secrets in place before
   the first CI plan; `AWS_DEPLOY_ROLE_ARN` becomes available after apply. Run
   **Deploy production** only after infrastructure and external configuration
   are ready:

   | Name | Type | Value |
   | --- | --- | --- |
   | `AWS_REGION` | variable | `ap-south-1` |
   | `ECR_REGISTRY` | variable | Terraform ECR host |
   | `ECR_REPOSITORY` | variable | `blanket-run-prod-api` |
   | `ECS_CLUSTER` | variable | Terraform output |
   | `ECS_SERVICE` | variable | Terraform output |
   | `API_TASK_DEFINITION` | variable | `blanket-run-prod-api` |
   | `MIGRATION_TASK_DEFINITION` | variable | `blanket-run-prod-migrate` |
   | `PUBLIC_SUBNET_IDS` | variable | Terraform output, comma-separated |
   | `API_SECURITY_GROUP_ID` | variable | Terraform output |
   | `PRODUCTION_API_URL` | variable | `https://api.<domain>` |
   | `PRODUCTION_API_HEALTH_URL` | variable | `https://api.<domain>/api/v1/health` |
   | `PRODUCTION_WEB_URL` | variable | `https://app.<domain>` |
   | `AMPLIFY_APP_ID` | variable | classic Amplify app id |
   | `AMPLIFY_BRANCH` | variable | `main` |
   | `AWS_DEPLOY_ROLE_ARN` | secret | Terraform `github_deploy_role_arn` output |
   | `TERRAFORM_PLAN_ROLE_ARN` | secret | separately bootstrapped plan role, if using the plan workflow |
   | `TF_STATE_BUCKET` | variable | State bucket, if using the plan workflow |
   | `TF_DB_PASSWORD` | secret | Same value used for apply, if using the plan workflow |
   | `TF_JWT_ACCESS_SECRET` | secret | Same value used for apply, if using the plan workflow |
   | `ACM_CERTIFICATE_ARN` | variable | ACM certificate ARN, if using the plan workflow |

6. Seed production only as a deliberate one-off task with `SEED_ADMIN_EMAIL` and
   `SEED_ADMIN_PASSWORD` (12+ characters). The seed deletes existing demo data.
   Never run it on data you want to keep.

## Secrets and state

- Never commit `terraform.tfvars`, `.tfstate`, or generated plans.
- Pass sensitive values through `TF_VAR_*` environment variables.
- Use the encrypted S3 backend. The RDS password and JWT secret are in state.
- The database URL SSM parameter is Terraform-managed so TLS connection settings
  stay synchronized. Update `TF_VAR_db_password` and the RDS password together
  when rotating the database credential. The JWT parameter remains
  `ignore_changes`-managed for out-of-band rotation.
- The remote state bucket is external to this stack. Keep access limited to
  dedicated plan/apply roles; never grant the application or deployment role
  access to Terraform state.

## Known operational notes

- One Fargate task is intended for the MVP. CI runs migrations through a
  dedicated one-off task before updating the service; keep deployments
  serialized so migrations do not race.
- The RDS `final_snapshot_identifier` is fixed. If you destroy and recreate the
  stack, delete or rename the previous final snapshot first.
- RDS accepts the task security group only, never the internet.
- The custom PostgreSQL 16 parameter group explicitly requires SSL. The
  production Prisma URL uses the AWS RDS global CA bundle with strict
  certificate verification. The Docker image downloads the current public
  bundle from AWS during build. Staging URLs are not modified.
- Re-run `node prepare-cloudflare-ips.mjs` before manual Terraform plans and
  applies so the ALB security group reflects Cloudflare's currently published
  origin ranges. The Cloudflare WAF, rate limits, DNS, and origin configuration
  still require manual setup.
