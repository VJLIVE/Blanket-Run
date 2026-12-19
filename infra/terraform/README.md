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
| IAM roles (ECS execution/task, GitHub OIDC deploy) | Least-privilege runtime and CI access |

No NAT gateway is created. Fargate tasks run in public subnets with a public IP so
they can pull images and reach SSM/S3; their security group accepts traffic only
from the ALB. RDS remains private. This avoids the ~$32/month NAT cost.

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

Additional costs outside the Terraform stack: classic Amplify Hosting (free for
12 months for eligible new accounts, low usage after), Cloudflare Free, and the
domain name. Public IPv4 addresses are charged separately and are already
included above. Check the AWS Free Tier / credits page before relying on any
credit to cover taxes.

## Prerequisites

- Terraform 1.10+ (S3 state locking uses `use_lockfile`).
- AWS credentials with permission to create the resources above.
- An ACM certificate for `api.<domain>` in the same region. Create it with DNS
  validation; add the validation CNAMEs in Cloudflare as **DNS only**.
- A GitHub repository and the `owner/name` slug.
- An S3 bucket for Terraform state with versioning and SSE enabled.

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
```

## Plan (required before apply)

```bash
cd infra/terraform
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

terraform plan -out=tfplan
```

Review the plan. The GitHub Actions `Terraform plan` workflow can also produce a
plan artifact and a plan summary for review without applying anything.

## Apply (only after approval)

```bash
terraform apply tfplan
```

## After apply

1. Configure the GitHub production environment and run the production workflow.
   It builds an immutable image tagged with `$GITHUB_SHA`, registers SHA-pinned
   API and migration task definitions, runs `prisma migrate deploy` as a one-off
   Fargate task, updates the ECS service, waits for health, then triggers
   classic Amplify. The initial `bootstrap` task definitions are placeholders
   and will not start.
2. Create the Cloudflare records from `infra/cloudflare/README.md`.
3. Confirm `https://api.<domain>/api/v1/health` returns 200.
4. Configure **classic** AWS Amplify Hosting (manual, because it requires a
   GitHub OAuth token), not the new Amplify Gen3 flow:
   - Connect the repository, branch `main`, app root `apps/web`.
   - Framework: Next.js SSR / `WEB_COMPUTE`.
   - Build spec: root `amplify.yml` (`baseDirectory: .next`).
   - Node: 22.
   - Environment: `BACKEND_URL=https://api.<domain>` and
     `NEXT_PUBLIC_API_BASE=/api/v1`.
   - Add the custom domain and create the Cloudflare CNAME as DNS-only until the
     Amplify certificate is active.
5. Put the following GitHub repository variables and secrets in place, then run
   **Deploy production**:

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

6. Enable GitHub environment protection for `production` so production deploys
   require a reviewer.
7. Seed production only as a deliberate one-off task with `SEED_ADMIN_EMAIL` and
   `SEED_ADMIN_PASSWORD` (12+ characters). The seed deletes existing demo data.
   Never run it on data you want to keep.

## Secrets and state

- Never commit `terraform.tfvars`, `.tfstate`, or generated plans.
- Pass sensitive values through `TF_VAR_*` environment variables.
- Use the encrypted S3 backend. The RDS password and JWT secret are in state.
- The SSM parameters use `ignore_changes = [value]`, so rotate them out-of-band
  (SSM console/CLI) and force a new ECS deployment without Terraform reverting
  the value. Rotate the database password and URL together.

## Known operational notes

- One Fargate task is intended for the MVP. Prisma migrations run when the task
  starts; if you scale beyond one task, move migrations to a dedicated one-off
  task so concurrent deploy starts do not race.
- The RDS `final_snapshot_identifier` is fixed. If you destroy and recreate the
  stack, delete or rename the previous final snapshot first.
- RDS accepts the task security group only, never the internet.
- Enable `rds.force_ssl=1` and configure a CA bundle for `sslmode=verify-full`
  before handling real personal data. This baseline keeps deployment simple.
