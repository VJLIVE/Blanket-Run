variable "project_name" {
  description = "Short name used to prefix AWS resources."
  type        = string
  default     = "blanket-run"
}

variable "environment" {
  description = "Deployment environment name."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region for all production resources."
  type        = string
  default     = "ap-south-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the production VPC."
  type        = string
  default     = "10.42.0.0/16"
}

variable "db_instance_class" {
  description = "RDS instance class. db.t4g.micro keeps staging/production MVP cost low."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_name" {
  description = "PostgreSQL database name."
  type        = string
  default     = "blanket_run"
}

variable "db_username" {
  description = "PostgreSQL master username."
  type        = string
  default     = "blanket"
}

variable "db_password" {
  description = "PostgreSQL master password. Supply via TF_VAR_db_password; never commit it."
  type        = string
  sensitive   = true
}

variable "jwt_access_secret" {
  description = "Production JWT signing secret. Supply via TF_VAR_jwt_access_secret."
  type        = string
  sensitive   = true
}

variable "acm_certificate_arn" {
  description = "ACM certificate ARN for the API domain (validated through Cloudflare DNS)."
  type        = string
}

variable "public_api_url" {
  description = "Public HTTPS base URL of the production API, e.g. https://api.example.org"
  type        = string
}

variable "web_origin" {
  description = "Public origin of the production web app, used for CORS."
  type        = string
}

variable "amplify_app_id" {
  description = "Existing Amplify app ID used to scope the GitHub deploy role."
  type        = string

  validation {
    condition     = length(trimspace(var.amplify_app_id)) > 0
    error_message = "Set amplify_app_id to the existing production Amplify app ID."
  }
}

variable "amplify_branch" {
  description = "Amplify branch that the GitHub deploy role may release."
  type        = string
  default     = "main"
}

variable "cloudflare_ipv4_cidrs" {
  description = "IPv4 CIDRs fetched from Cloudflare's published IP ranges before planning."
  type        = set(string)

  validation {
    condition     = length(var.cloudflare_ipv4_cidrs) > 0
    error_message = "Refresh Cloudflare's published IPv4 ranges before running Terraform."
  }
}

variable "cloudflare_ipv6_cidrs" {
  description = "IPv6 CIDRs fetched from Cloudflare's published IP ranges before planning."
  type        = set(string)

  validation {
    condition     = length(var.cloudflare_ipv6_cidrs) > 0
    error_message = "Refresh Cloudflare's published IPv6 ranges before running Terraform."
  }
}

variable "api_cpu" {
  description = "Fargate task CPU units (256 = 0.25 vCPU)."
  type        = number
  default     = 256
}

variable "api_memory" {
  description = "Fargate task memory in MiB."
  type        = number
  default     = 512
}

variable "api_desired_count" {
  description = "Number of API tasks. Keep at 1 to control cost; CI runs migrations as a one-off task."
  type        = number
  default     = 1
}

variable "image_tag" {
  description = "Bootstrap image tag. CI registers immutable Git SHA revisions; this tag is only used before the first CI deploy."
  type        = string
  default     = "bootstrap"
}

variable "database_url_parameter_name" {
  description = "SSM SecureString parameter holding the production DATABASE_URL."
  type        = string
  default     = "/blanket-run/prod/database-url"
}

variable "jwt_parameter_name" {
  description = "SSM SecureString parameter holding JWT_ACCESS_SECRET."
  type        = string
  default     = "/blanket-run/prod/jwt-access-secret"
}

variable "github_repository" {
  description = "GitHub repository in owner/name form, used to scope the OIDC deploy role."
  type        = string
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC provider. Set false if the account already has one."
  type        = bool
  default     = true
}

variable "github_oidc_provider_arn" {
  description = "Existing GitHub OIDC provider ARN when create_github_oidc_provider is false."
  type        = string
  default     = ""
}

variable "enable_deletion_protection" {
  description = "Protect the load balancer and database from accidental deletion."
  type        = bool
  default     = true
}

variable "db_skip_final_snapshot" {
  description = "Skip the final RDS snapshot on destroy. Keep false for production data safety."
  type        = bool
  default     = false
}
