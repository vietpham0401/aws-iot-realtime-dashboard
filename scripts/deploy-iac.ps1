# Deploy CloudFormation IaC stack (isolated with StackSuffix=iac)
# Usage: powershell -ExecutionPolicy Bypass -File .\scripts\deploy-iac.ps1

$ErrorActionPreference = "Stop"

$STACK_NAME = "iot-dashboard-iac"
$REGION = "us-east-1"
$TEMPLATE = "C:\CLOUDCPTF\infra\template.yaml"
$ENV_FILE = "C:\CLOUDCPTF\.env"

if (-not (Test-Path $ENV_FILE)) {
  throw "Khong tim thay file $ENV_FILE (chua JWT_SECRET). Hay kiem tra lai!"
}

$JWT_SECRET = (Get-Content $ENV_FILE | Where-Object { $_ -like "JWT_SECRET=*" }).Split("=")[1].Trim()

Write-Output "=== 1. Validate CloudFormation template ==="
aws cloudformation validate-template --template-body "file://$TEMPLATE" --region $REGION --no-cli-pager

Write-Output "`n=== 2. Deploy CloudFormation stack '$STACK_NAME' ==="
aws cloudformation deploy --stack-name $STACK_NAME --template-file $TEMPLATE --region $REGION --parameter-overrides "StackSuffix=iac" "JwtSecret=$JWT_SECRET" "DemoPasscode=cloud2026" --tags "Project=RealtimeIoTDashboard" "Owner=24110147" --no-cli-pager

Write-Output "`n=== 3. Stack Outputs ==="
aws cloudformation describe-stacks --stack-name $STACK_NAME --region $REGION --query "Stacks[0].Outputs[].{Key:OutputKey,Value:OutputValue}" --output table --no-cli-pager
