# Báo cáo Tuần 3 — Bảo mật, Giám sát CloudWatch & Tự động hóa CloudFormation (IaC)

- **Môn học**: Điện toán Đám mây (Cloud Computing — Đợt 2, HK1 2026–2027)
- **GVHD**: Huỳnh Xuân Phụng
- **Sinh viên thực hiện**: `Phạm Thế Việt` — **MSSV**: `24110147` (Nhóm 1 người)
- **AWS Region**: `us-east-1` | **AWS Account ID**: `851725395539` | **IAM**: `LabRole`
- **GitHub Repository**: [https://github.com/vietpham0401/aws-iot-realtime-dashboard](https://github.com/vietpham0401/aws-iot-realtime-dashboard)

---

## 1. Mục tiêu Tuần 3 (Bám sát nhận xét Tuần 2 của GVHD)
1. **Gia cố bảo mật & Kiểm thử âm tính (Negative Testing)**: Tự động hóa 5 kịch bản tấn công/vi phạm quyền (`SEC-01A` → `SEC-04`) lên API Gateway & AWS IoT Core Custom Authorizer, kèm đo lặp lại độ trễ điều khiển ngược (RTT 5 lần).
2. **Giám sát CloudWatch (Observability & Cost Governance)**: Thiết lập Log Retention 7 ngày cho 2 Log Group Lambda, truy vết `AUTHZ_ALLOW` / `AUTHZ_DENY` qua CloudWatch Logs Insights, tạo Metric Filters, 2 CloudWatch Alarms và Dashboard 4 widget.
3. **Tự động hóa hạ tầng bằng AWS CloudFormation (IaC)**: Viết `infra/template.yaml` (dùng `LabRoleArn`, không tạo IAM Role mới), triển khai stack cô lập `iot-dashboard-iac`, kiểm thử Outputs thật và xóa sạch stack (`DELETE_COMPLETE`) bằng 1 lệnh.
4. **Kỷ luật Git**: Tách riêng **4 commit độc lập theo từng hạng mục** và ghi rõ commit hash trong báo cáo.

---

## 2. Kết quả Kiểm thử Bảo mật Âm tính & Đo độ trễ RTT lặp lại (Commit `24fefbb`)

### 2.1. Kiểm thử 5 kịch bản tấn công / vi phạm quyền (`scripts/security-test.mjs`)

| Mã test | Kịch bản kiểm thử | Kết quả kỳ vọng | Kết quả thực tế (08:20 22/12/2026) | Trạng thái |
| :---: | :--- | :--- | :--- | :---: |
| **SEC-01A** | Sai passcode gửi lên API Gateway | Từ chối `401 Unauthorized` | `HTTP 401 — {"error":"Unauthorized: Invalid passcode"}` | Đạt |
| **SEC-01B** | Yêu cầu thiết bị ngoài phạm vi (`sensor-99`) | Từ chối `403 Forbidden` | `HTTP 403 — {"error":"Forbidden: Device 'sensor-99' is not permitted"}` | Đạt |
| **SEC-02** | Sửa chữ ký JWT khi kết nối WSS | Custom Authorizer chặn & ghi `AUTHZ_DENY` | WebSocket/MQTT bị AWS IoT Core đóng ngay; log `Invalid JWT signature` | Đạt |
| **SEC-03** | Dùng JWT thật nhưng giả mạo `clientId` khác (`web-attacker-999999`) | Custom Authorizer chặn (`ClientId mismatch`) | WebSocket/MQTT bị đóng ngay; log `ClientId mismatch` | Đạt |
| **SEC-04** | Trình duyệt hợp lệ cố tình `PUBLISH` giả lên `/telemetry` (vi phạm Least Privilege) | AWS IoT Core ngắt kết nối cưỡng bức | Kết nối ban đầu thành công, ngay khi publish `/telemetry` bị IoT Core **force disconnect** (không nhận PUBACK) | Đạt |

- **Minh chứng**: [w3_01_security_negative_tests.png](../evidence/week3/w3_01_security_negative_tests.png) (`5/5 SECURITY TESTS PASSED`).

### 2.2. Đo lặp lại độ trễ điều khiển ngược End-to-End RTT (`scripts/latency-bench.mjs`, 5 lần)

| Lần đo | Lệnh gửi (`SET_LED`) | `cmdId` | Độ trễ khứ hồi RTT (ms) |
| :---: | :---: | :--- | :---: |
| Run #1 | `ON` | `bench-1-3718` | `963 ms` |
| Run #2 | `OFF` | `bench-2-5294` | `987 ms` |
| Run #3 | `ON` | `bench-3-6893` | `1456 ms` |
| Run #4 | `OFF` | `bench-4-8954` | `991 ms` |
| Run #5 | `ON` | `bench-5-0558` | `911 ms` |
| **Tổng hợp** | **5 lần liên tiếp** | — | **Min = `911 ms` · Avg = `1061.6 ms` · Max = `1456 ms`** |

> *Phân tích*: Chu trình điều khiển ngược đi qua 2 chặng xuyên Thái Bình Dương (`Browser VN → AWS IoT Core us-east-1 → Device VN → AWS IoT Core us-east-1 → Browser VN`, định tuyến qua WARP 1.1.1.1), nên RTT trung bình ~1.06s (~265 ms/chặng một chiều). Run #3 cao hơn (`1456 ms`) phản ánh biến động jitter mạng quốc tế.

---

## 3. Kết quả Giám sát CloudWatch — Logs Insights, Dashboard & Alarms (Commit `1efaa22`)

| Thành phần giám sát | Cấu hình thực tế (`us-east-1`) | Kết quả kiểm chứng | Minh chứng |
| :--- | :--- | :--- | :--- |
| **Log Retention (Tối ưu chi phí)** | `/aws/lambda/iot-token-issuer` và `/aws/lambda/iot-custom-authorizer` đặt `RetentionInDays = 7`, gắn tag `Project`/`Owner` | `describe-log-groups` xác nhận cả 2 nhóm đều `RetentionDays = 7` | [w3_04_cloudwatch_alarms_retention.png](../evidence/week3/w3_04_cloudwatch_alarms_retention.png) |
| **Logs Insights truy vết Custom Authorizer** | Query lọc `/AUTHZ_/` trên `/aws/lambda/iot-custom-authorizer` | Truy vết rõ **7/7 bản ghi**: `AUTHZ_ALLOW` (cấp quyền `sensor-01`) và `AUTHZ_DENY` (`Invalid JWT signature`, `ClientId mismatch`) kèm timestamp chính xác | [w3_02_cloudwatch_logs_custom_authorizer.png](../evidence/week3/w3_02_cloudwatch_logs_custom_authorizer.png) |
| **Metric Filters & CloudWatch Alarms** | 2 Metric Filters (`AuthzDenyCount`, `AuthzAllowCount` trong namespace `RealtimeIoTDashboard`); 2 Alarms gắn tag: `RealtimeIoT-AuthzDenySpike` (`>= 2 / 5 phút`) & `RealtimeIoT-CustomAuthorizerErrors` (`>= 1 / 5 phút`) | Khi chạy `security-test.mjs`, `RealtimeIoT-AuthzDenySpike` chuyển đỏ **`In alarm` thật**; `RealtimeIoT-CustomAuthorizerErrors` xanh **`OK`** (0 lỗi runtime) | [w3_04_cloudwatch_alarms_retention.png](../evidence/week3/w3_04_cloudwatch_alarms_retention.png) |
| **CloudWatch Dashboard** | `RealtimeIoTDashboard-Monitor` (`infra/cloudwatch-dashboard.json`) gồm 4 widget: Lambda Invocations, Lambda Duration/Errors, AWS IoT Core MQTT, API Gateway & Authz Allow/Deny | Cả 4 biểu đồ hiển thị số liệu thật trong khung `1h` (`Connect.Success`, `PublishIn/Out`, `API Requests`, `4xx`, `Duration ~63–65 ms`, `0 Errors`) | [w3_03_cloudwatch_dashboard.png](../evidence/week3/w3_03_cloudwatch_dashboard.png) |

---

## 4. Kết quả Tự động hóa Hạ tầng với AWS CloudFormation IaC (Commit `88de11c`)

### 4.1. Thiết kế Template `infra/template.yaml` (Chuẩn AWS Learner Lab)
- **Tuân thủ IAM**: Không khai báo bất kỳ `AWS::IAM::Role` nào; nhận **`LabRoleArn`** qua `Parameter` và cấp quyền gọi Lambda bằng 2 tài nguyên `AWS::Lambda::Permission` (Resource-based Policy).
- **Cô lập môi trường test**: Dùng tham số `StackSuffix=iac` để dựng song song stack **`iot-dashboard-iac`** mà không ảnh hưởng tới hạ tầng Tuần 2 đang hoạt động.
- **14 tài nguyên được quản lý trọn gói bởi IaC**: `AWS::S3::Bucket` (1) + `BucketPolicy` (2), 2 `AWS::Logs::LogGroup` retention 7 ngày (3–4), 2 `AWS::Lambda::Function` `Node.js 20.x` inline `ZipFile` CommonJS (5–6), `AWS::ApiGatewayV2::Api` (7) + `Integration` (8) + 2 `Route` `POST/OPTIONS /auth/token` (9–10) + `Stage` `$default` (11), `AWS::IoT::Authorizer` `SigningDisabled: true`, `ACTIVE` (12) + 2 `AWS::Lambda::Permission` (13–14).

### 4.2. Kiểm chứng vòng đời đầy đủ (Create → Test → Delete)

| Giai đoạn | Thao tác tự động | Kết quả thực tế ghi nhận | Minh chứng |
| :--- | :--- | :--- | :--- |
| **1. Validate & Deploy** | `scripts/deploy-iac.ps1` (`validate-template` + `cloudformation deploy`) | Stack `iot-dashboard-iac` đạt **`CREATE_COMPLETE`** (08:38:17 UTC+0700), xuất đủ **5 Outputs** (`BucketName`, `WebsiteURL`, `TokenApiEndpoint: https://1dg536j6hf.execute-api.us-east-1.amazonaws.com/auth/token`, `AuthorizerName: iot-dashboard-authorizer-iac`, `AuthorizerArn`) | [w3_05_cfn_create_complete.png](../evidence/week3/w3_05_cfn_create_complete.png) |
| **2. Verify Stack mới** | Gọi `POST` tới `TokenApiEndpoint` mới & chạy `aws iot test-invoke-authorizer` trên `iot-dashboard-authorizer-iac` | API trả `200 OK` (`clientId=web-iac24110147-2ba682`); Authorizer trả **`"isAuthenticated": true`**, `principalId="iac24110147webiac241101472ba682"` cùng đầy đủ policy Least Privilege | [w3_06_cfn_verify_outputs.png](../evidence/week3/w3_06_cfn_verify_outputs.png) |
| **3. Cleanup (Xóa sạch)** | `scripts/cleanup-iac.ps1` (làm trống S3 bucket tạm + `delete-stack` + `wait stack-delete-complete`) | Stack `iot-dashboard-iac` chuyển sang **`DELETE_COMPLETE`** sạch sẽ, xác nhận trên cả PowerShell lẫn CloudFormation Console (`Filter status: Deleted`) | [w3_07_cfn_delete_complete.png](../evidence/week3/w3_07_cfn_delete_complete.png) |

---

## 5. Bảng Lịch sử Commit & Hash Tuần 3 (Tách riêng từng hạng mục)

| STT | Commit Hash | Thời gian (UTC+07) | Nội dung chính |
| :---: | :---: | :---: | :--- |
| 1 | `24fefbb` | `22/12/2026 08:23` | `Week 3 (1/4): add security negative tests (SEC-01 to SEC-04), RTT benchmark, and evidence` (`scripts/security-test.mjs`, `scripts/latency-bench.mjs`, `w3_01`) |
| 2 | `1efaa22` | `22/12/2026 08:35` | `Week 3 (2/4): add CloudWatch dashboard, log retention 7d, metric filters, alarms, and logs evidence` (`infra/cloudwatch-dashboard.json`, `w3_02`–`w3_04`) |
| 3 | `88de11c` | `22/12/2026 08:48` | `Week 3 (3/4): add CloudFormation IaC template, deploy/cleanup scripts, and create-test-delete evidence` (`infra/template.yaml`, `scripts/deploy-iac.ps1`, `scripts/cleanup-iac.ps1`, `w3_05`–`w3_07`) |
| 4 | `05ed1a0` | `22/12/2026 08:51` | `Week 3 (4/4): finalize Week3_Report with commit hashes and update WORKLOG` (`docs/reports/Week3_Report.md`, `WORKLOG.md`, chuẩn hóa tên `w3_01`) |

---

## 6. Khó khăn gặp phải & Cách giải quyết (Tuần 3)

| Khó khăn | Nguyên nhân | Cách giải quyết |
| :--- | :--- | :--- |
| CloudFormation `Code: ZipFile` trên Node.js 20 mặc định lưu thành `index.js` (CommonJS) thay vì `.mjs` | Dùng cú pháp ESM `import/export` trong inline `ZipFile` sẽ gây lỗi `Cannot use import statement outside a module` | Chuyển mã inline trong `infra/template.yaml` sang CommonJS (`require("crypto")`, `exports.handler`) và giữ dung lượng mỗi hàm dưới giới hạn 4 KB của CloudFormation |
| Không thấy stack `iot-dashboard-iac` trong mục `Active` trên CloudFormation Console sau khi test | Đã chạy luôn `cleanup-iac.ps1` xóa stack ngay sau khi verify nên AWS chuyển stack sang danh sách `Deleted` | Chuyển `Filter status` sang `Deleted` để chụp `w3_07_cfn_delete_complete.png`, đồng thời chạy lại 1 vòng `deploy-iac.ps1` để chụp `w3_05_cfn_create_complete.png` rồi xóa lại sạch sẽ |
| Snipping Tool lưu trùng đuôi `.png.png` cho ảnh `w3_01` | Gõ thêm `.png` trong ô tên file khi Snipping Tool đã tự gắn phần mở rộng | Đổi tên lại chuẩn `w3_01_security_negative_tests.png` và lưu các ảnh `w3_02`–`w3_07` không gõ thêm đuôi `.png` |

---

## 7. Worklog Tuần 3 & Tuyên bố sử dụng AI

- **Tổng thời gian thực hiện Tuần 3**: `9.0 giờ` (chi tiết xem file [WORKLOG.md](../../WORKLOG.md)).
- **Trạng thái khai báo AI trên Form nộp bài**: **`ai_used = true`** *(khớp với bảng dưới đây)*.

| Hạng mục có AI hỗ trợ | Công cụ AI | Vai trò của sinh viên |
| :--- | :--- | :--- |
| Lên kế hoạch Tuần 3 bám sát nhận xét GVHD; viết khung `scripts/security-test.mjs` và `scripts/latency-bench.mjs` | Gemini (Antigravity) | Tự chạy kiểm thử 5 kịch bản bảo mật và đo RTT 5 lần trên AWS Learner Lab thật, kiểm chứng kết quả và commit riêng (`24fefbb`) |
| Soạn `infra/cloudwatch-dashboard.json` và bộ lệnh CLI cấu hình Log Retention, Metric Filter, Alarm | Gemini (Antigravity) | Tự triển khai trên AWS, chạy truy vấn Logs Insights, kiểm tra Alarm `In alarm` thật, chụp 3 ảnh minh chứng và commit riêng (`1efaa22`) |
| Viết template CloudFormation `infra/template.yaml` (dùng `LabRoleArn`) và 2 script `deploy-iac.ps1`, `cleanup-iac.ps1` | Gemini (Antigravity) | Tự chạy kiểm chứng toàn bộ vòng đời Create → Verify Outputs → Delete trên AWS thật, chụp 3 ảnh minh chứng và commit riêng (`88de11c`) |
| Soạn khung `Week3_Report.md` và cập nhật `WORKLOG.md` | Gemini (Antigravity) | Đối chiếu số liệu thật, hash commit, ảnh minh chứng và chịu trách nhiệm toàn bộ nội dung báo cáo |
