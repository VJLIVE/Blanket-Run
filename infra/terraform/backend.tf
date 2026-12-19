# Remote state is mandatory for production: it keeps secrets and state out of the
# repository and enables S3-native state locking.
#
# Initialise with:
#   terraform init \
#     -backend-config="bucket=<state-bucket>" \
#     -backend-config="key=blanket-run/prod/terraform.tfstate" \
#     -backend-config="region=ap-south-1" \
#     -backend-config="encrypt=true" \
#     -backend-config="use_lockfile=true"
terraform {
  backend "s3" {}
}
