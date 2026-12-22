# Cleanly delete the isolated CloudFormation IaC test stack (empties S3 bucket first)
# Usage: powershell -ExecutionPolicy Bypass -File .\scripts\cleanup-iac.ps1

$ErrorActionPreference = "Stop"

$STACK_NAME = "iot-dashboard-iac"
$REGION = "us-east-1"

Write-Output "=== 1. Lay ten S3 Bucket cua stack '$STACK_NAME' ==="
$BUCKET = aws cloudformation describe-stacks --stack-name $STACK_NAME --region $REGION --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" --output text --no-cli-pager

if ($BUCKET -and $BUCKET -ne "None") {
  Write-Output "=== 2. Lam trong S3 Bucket '$BUCKET' truoc khi xoa stack ==="
  aws s3 rm "s3://$BUCKET" --recursive --region $REGION
}

Write-Output "=== 3. Xoa CloudFormation stack '$STACK_NAME' ==="
aws cloudformation delete-stack --stack-name $STACK_NAME --region $REGION

Write-Output "=== 4. Cho stack xoa hoan tat (DELETE_COMPLETE)... ==="
aws cloudformation wait stack-delete-complete --stack-name $STACK_NAME --region $REGION
Write-Output "DONE: Stack '$STACK_NAME' da duoc xoa sach (DELETE_COMPLETE)!"
