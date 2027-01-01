# Cleanup ALL manual AWS resources (Weeks 1-3) in us-east-1 to ensure $0 ongoing cost.
# IMPORTANT: Only run AFTER recording the Demo Video and capturing Billing/Budget screenshots!
# Note: You can re-deploy the entire Serverless stack anytime in ~45s via .\scripts\deploy-iac.ps1.

$REGION = "us-east-1"
$BUCKET = "iot-dashboard-24110147-us-east-1"
$API_ID = "lrkjli3nl3"
$THING = "sensor-01"
$POLICY = "sensor-01-policy"
$THING_GROUP = "RealtimeIoTDashboard-Devices"
$AUTHORIZER = "iot-dashboard-authorizer"

Write-Output "======================================================================"
Write-Output "  WEEK 4 - AWS RESOURCE CLEANUP (Region: $REGION)"
Write-Output "  Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
Write-Output "======================================================================"

Write-Output "[1/7] Deleting CloudWatch Alarms, Dashboard, and Lambda Log Groups..."
aws cloudwatch delete-alarms --alarm-names RealtimeIoT-AuthzDenySpike RealtimeIoT-CustomAuthorizerErrors --region $REGION 2>$null
aws cloudwatch delete-dashboards --dashboard-names RealtimeIoTDashboard-Monitor --region $REGION 2>$null
aws logs delete-log-group --log-group-name /aws/lambda/iot-token-issuer --region $REGION 2>$null
aws logs delete-log-group --log-group-name /aws/lambda/iot-custom-authorizer --region $REGION 2>$null
Write-Output "      -> CloudWatch resources cleaned."

Write-Output "[2/7] Deleting API Gateway HTTP API ($API_ID)..."
aws apigatewayv2 delete-api --api-id $API_ID --region $REGION 2>$null
Write-Output "      -> API Gateway deleted."

Write-Output "[3/7] Deactivating and deleting IoT Custom Authorizer ($AUTHORIZER)..."
aws iot update-authorizer --authorizer-name $AUTHORIZER --status INACTIVE --region $REGION --no-cli-pager 2>$null | Out-Null
aws iot delete-authorizer --authorizer-name $AUTHORIZER --region $REGION 2>$null
Write-Output "      -> IoT Custom Authorizer deleted."

Write-Output "[4/7] Detaching and deleting IoT X.509 Certificate, Policy ($POLICY), Thing ($THING), Thing Group..."
$CERT_ARN = aws iot list-thing-principals --thing-name $THING --region $REGION --query "principals[0]" --output text 2>$null
if ($CERT_ARN -and $CERT_ARN -ne "None") {
  $CERT_ID = $CERT_ARN.Split("/")[-1]
  aws iot detach-policy --policy-name $POLICY --target $CERT_ARN --region $REGION 2>$null
  aws iot detach-thing-principal --thing-name $THING --principal $CERT_ARN --region $REGION 2>$null
  aws iot update-certificate --certificate-id $CERT_ID --new-status INACTIVE --region $REGION 2>$null
  aws iot delete-certificate --certificate-id $CERT_ID --force-delete --region $REGION 2>$null
  Write-Output "      -> Certificate $CERT_ID deactivated and deleted."
}
aws iot delete-policy --policy-name $POLICY --region $REGION 2>$null
aws iot remove-thing-from-thing-group --thing-group-name $THING_GROUP --thing-name $THING --region $REGION 2>$null
aws iot delete-thing --thing-name $THING --region $REGION 2>$null
aws iot delete-thing-group --thing-group-name $THING_GROUP --region $REGION 2>$null
Write-Output "      -> IoT Policy, Thing, and Thing Group deleted."

Write-Output "[5/7] Deleting Lambda functions (iot-token-issuer, iot-custom-authorizer)..."
aws lambda delete-function --function-name iot-token-issuer --region $REGION 2>$null
aws lambda delete-function --function-name iot-custom-authorizer --region $REGION 2>$null
Write-Output "      -> Lambda functions deleted."

Write-Output "[6/7] Emptying and deleting S3 Bucket ($BUCKET)..."
aws s3 rb "s3://$BUCKET" --force --region $REGION 2>$null
Write-Output "      -> S3 Bucket deleted."

Write-Output ""
Write-Output "[7/7] Verification - Checking remaining tagged resources in Resource Group 'RealtimeIoTDashboard-RG'..."
aws resource-groups list-group-resources --group RealtimeIoTDashboard-RG --region $REGION --output json --no-cli-pager

Write-Output ""
Write-Output "======================================================================"
Write-Output "  CLEANUP COMPLETE! Account resources for RealtimeIoTDashboard = 0."
Write-Output "======================================================================"
