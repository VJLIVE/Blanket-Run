output "alb_dns_name" {
  description = "ALB DNS name. Create a proxied Cloudflare CNAME for the API domain pointing here."
  value       = aws_lb.api.dns_name
}

output "api_base_url" {
  description = "Public API base URL configured for the clients."
  value       = var.public_api_url
}

output "ecr_repository_url" {
  description = "ECR repository URL used by the production deploy workflow."
  value       = aws_ecr_repository.api.repository_url
}

output "ecs_cluster_name" {
  description = "ECS cluster name."
  value       = aws_ecs_cluster.main.name
}

output "ecs_service_name" {
  description = "ECS service name."
  value       = aws_ecs_service.api.name
}

output "api_task_definition_family" {
  description = "API task definition family. CI registers immutable Git SHA revisions in this family."
  value       = aws_ecs_task_definition.api.family
}

output "migration_task_definition_family" {
  description = "One-off Prisma migration task definition family. CI runs this before updating the service."
  value       = aws_ecs_task_definition.migrate.family
}

output "public_subnet_ids" {
  description = "Public subnet IDs used by the one-off migration task."
  value       = aws_subnet.public[*].id
}

output "api_security_group_id" {
  description = "Security group used by the API and one-off migration task."
  value       = aws_security_group.api.id
}

output "rds_endpoint" {
  description = "Private RDS endpoint (not publicly accessible)."
  value       = aws_db_instance.main.endpoint
  sensitive   = true
}

output "uploads_bucket" {
  description = "S3 bucket for organisation logos."
  value       = aws_s3_bucket.uploads.bucket
}

output "github_deploy_role_arn" {
  description = "Set as the AWS_DEPLOY_ROLE_ARN GitHub secret."
  value       = aws_iam_role.github_deploy.arn
}

output "cloudwatch_log_group" {
  description = "ECS API log group."
  value       = aws_cloudwatch_log_group.api.name
}
