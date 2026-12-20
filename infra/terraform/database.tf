resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db"
  subnet_ids = aws_subnet.private[*].id
}

resource "aws_db_parameter_group" "main" {
  name   = "${local.name}-postgres16"
  family = "postgres16"

  parameter {
    name         = "rds.force_ssl"
    value        = "1"
    apply_method = "immediate"
  }
}

resource "aws_db_instance" "main" {
  identifier     = "${local.name}-postgres"
  engine         = "postgres"
  engine_version = "16"
  instance_class = var.db_instance_class

  allocated_storage     = 20
  max_allocated_storage = 50
  storage_type          = "gp3"
  storage_encrypted     = true

  db_name  = var.db_name
  username = var.db_username
  password = var.db_password

  db_subnet_group_name   = aws_db_subnet_group.main.name
  parameter_group_name   = aws_db_parameter_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  publicly_accessible    = false
  multi_az               = false

  backup_retention_period    = 7
  backup_window              = "02:00-03:00"
  maintenance_window         = "sun:03:00-sun:04:00"
  auto_minor_version_upgrade = true
  apply_immediately          = false

  performance_insights_enabled = false
  deletion_protection          = var.enable_deletion_protection
  skip_final_snapshot          = var.db_skip_final_snapshot
  final_snapshot_identifier    = var.db_skip_final_snapshot ? null : "${local.name}-final-snapshot"
  delete_automated_backups     = false

  copy_tags_to_snapshot = true
}

# ECS reads these SecureString values at task start. Terraform manages the
# database URL so TLS settings stay current; the JWT value remains rotatable
# out-of-band.
resource "aws_ssm_parameter" "database_url" {
  name        = var.database_url_parameter_name
  description = "Blanket Run production DATABASE_URL"
  type        = "SecureString"
  value       = "postgresql://${var.db_username}:${urlencode(var.db_password)}@${aws_db_instance.main.address}:${aws_db_instance.main.port}/${var.db_name}?schema=public&connection_limit=10&sslmode=require&sslaccept=strict&sslrootcert=/app/prisma/rds-global-bundle.pem"
}

resource "aws_ssm_parameter" "jwt_access_secret" {
  name        = var.jwt_parameter_name
  description = "Blanket Run production JWT signing secret"
  type        = "SecureString"
  value       = var.jwt_access_secret

  lifecycle {
    ignore_changes = [value]
  }
}
