# Báo cáo Tuần 4 (Tuần cuối) — Tổng Kiểm thử End-to-End, Chi phí, Dọn Tài nguyên & Video Demo

- **Môn học**: Điện toán Đám mây (Cloud Computing — Đợt 2, HK1 2026–2027)
- **GVHD**: Huỳnh Xuân Phụng
- **Sinh viên thực hiện**: `Phạm Thế Việt` — **MSSV**: `24110147` (Nhóm 1 người)
- **AWS Region**: `us-east-1` | **AWS Account ID**: `851725395539` | **IAM**: `LabRole`
- **GitHub Repository**: [https://github.com/vietpham0401/aws-iot-realtime-dashboard](https://github.com/vietpham0401/aws-iot-realtime-dashboard)
- **Video Demo (≤ 10 phút)**: [Xem Video Demo trên Google Drive](https://drive.google.com/file/d/1icVjzeTdzWKhs6r5OM-sMjCVaIisUW0u/view?usp=sharing)
- **Báo cáo Tổng hợp Cuối kỳ**: [docs/reports/Final_Report.md](./Final_Report.md)

---

## 1. Hoàn thiện 2 góp ý nhỏ Tuần 3 của GVHD (Commit `0c54f4f`)
1. Đối chiếu lại `infra/template.yaml` và sửa chính xác số lượng tài nguyên quản lý bởi CloudFormation từ `13` → **`14 tài nguyên`** trong `Week3_Report.md` và `WORKLOG.md`.
2. Điền đầy đủ commit hash **`05ed1a0`** (`22/12/2026 08:51`) vào dòng Commit #4 trong bảng lịch sử commit của `Week3_Report.md`.

---

## 2. Kết quả Tổng Kiểm thử End-to-End (10/10 Test Cases — 100% Đạt)

Kiểm thử tự động bằng [scripts/e2e-test.mjs](../../scripts/e2e-test.mjs) kết hợp kiểm chứng trực tiếp trên 2 cửa sổ trình duyệt S3 (`01/01/2027 13:49–13:52`):

| # | Test Case | Kịch bản kiểm thử | Kết quả thực tế ghi nhận | Trạng thái |
| :-: | :--- | :--- | :--- | :-: |
| **TC01** | Telemetry mTLS X.509 | Thiết bị `sensor-01` gửi JSON cảm biến định kỳ qua cổng 8883 | Nhận gói `#22`: `temp=32.24°C, humid=65.3%, fan=OFF, led=OFF, interval=2s` đúng schema (`w4_01`) | Đạt |
| **TC02** | API Gateway Token Issuer | Gửi passcode đúng (`cloud2026`), sai passcode, và `deviceId=sensor-99` | Hợp lệ `HTTP 200` (TTL `1800s`), sai passcode `HTTP 401`, sai thiết bị `HTTP 403` (`w4_01`) | Đạt |
| **TC03** | MQTT/WSS Custom Authorizer | Trình duyệt kết nối `wss://.../mqtt?x-amz-customauthorizer-name=iot-dashboard-authorizer` (không Cognito) | Kết nối thành công `clientId=web-e2e24110147-6f2538`, subscribe `/telemetry` & `/status` (`w4_01`) | Đạt |
| **TC04** | Điều khiển ngược `SET_FAN=ON` | Gửi lệnh bật quạt xuống `/command`, theo dõi ACK & nhiệt độ giảm | Nhận `ACK` (`RTT=1003 ms`), nhiệt độ giảm liên tục `32.24°C → 30.31°C → 29.39°C` (`FAN=ON`) (`w4_01`) | Đạt |
| **TC05** | Điều khiển ngược `SET_LED` | Gửi liên tiếp `SET_LED=ON` và `SET_LED=OFF` | Nhận đủ 2 `ACK` khớp trạng thái (`940 ms` và `968 ms`) (`w4_01`) | Đạt |
| **TC06** | Đổi chu kỳ `SET_INTERVAL` | Đổi tần suất sang `1s`, đo khoảng cách 2 gói telemetry, rồi khôi phục `2s` | `ACK` đổi 1s (`977 ms`), khoảng cách đo được giữa 2 gói = **`1000 ms`**, khôi phục 2s `ACK` (`931 ms`) (`w4_01`) | Đạt |
| **TC07** | Multi-client Fan-out (2 tab) | 2 client/tab trình duyệt có `clientId` khác nhau cùng xem `sensor-01` | Tự động: `ClientA` & `ClientB` cùng nhận gói `#35`; Trình duyệt thật: 2 cửa sổ (`web-viet24110147-21b83e` & `5341c`) đồng bộ chính xác mẫu `#131` lúc `13:52:18` (`32.46°C`, `65.7%`) (`w4_01`, `w4_02`) | Đạt |
| **TC08** | Bảo mật âm tính (Negative Suite) | Sửa chữ ký JWT, giả mạo `clientId`, và trình duyệt cố publish `/telemetry` | `TamperedJWT=DENIED`, `SpoofedClientId=DENIED`, `Publish /telemetry=FORCE_DISCONNECT` (`w4_01`) | Đạt |
| **TC09** | Đo lặp lại độ trễ RTT (10 lần) | Gửi 10 lệnh điều khiển liên tiếp đo khứ hồi `Browser → IoT Core → Device → ACK` | 10 mẫu: `[920, 754, 725, 696, 751, 705, 782, 700, 782, 750] ms` → **Min = `696 ms` · Avg = `756.5 ms` · P95 = `920 ms` · Max = `920 ms`** (`w4_01`) | Đạt |
| **TC10** | Phục hồi kết nối (Reconnect) | Ngắt kết nối WSS, lấy phiên mới kết nối lại & gửi lệnh khôi phục `SET_FAN=OFF` | Kết nối lại `clientId=web-reconn24110147-acff8c`, nhận lại mẫu `#56`, `SET_FAN=OFF` nhận `ACK` (`945 ms`) (`w4_01`) | Đạt |

- **Minh chứng E2E**: [w4_01_e2e_10_test_cases.png](../evidence/week4/w4_01_e2e_10_test_cases.png), [w4_02_multi_tab_fanout_live.png](../evidence/week4/w4_02_multi_tab_fanout_live.png).

---

## 3. Báo cáo Chi phí Cuối khóa & Tối ưu Chi phí

### 3.1. Chi phí thực tế ghi nhận trên AWS Learner Lab (4 tuần)
- **AWS Academy Learner Lab Budget** ([w4_03_learner_lab_budget.png](../evidence/week4/w4_03_learner_lab_budget.png)): **`Used $1 of $50`** (tổng thời gian Lab tích lũy: **`05:00:00` — 300 phút**, `No running instance`).
- **AWS Console Home — Cost and usage** ([w4_04_aws_billing_cost.png](../evidence/week4/w4_04_aws_billing_cost.png)):
  - **Tháng 12/2026**: **CloudWatch = `$1.02`**, **AWS IoT Core = `$0.00`**, **Amazon S3 = `$0.00`**, **API Gateway = `$0.00`**, **Lambda = `$0.00`**.
  - **Tháng 01/2027 (hiện tại)**: **`$0.00`**.
- **Phân tích nguyên nhân `$1.02` ở CloudWatch**: Toàn bộ tầng nghiệp vụ cốt lõi (IoT Core, Lambda, API Gateway, S3) đều tiêu tốn **`$0.00`** nhờ kiến trúc **100% Serverless** và nằm gọn trong Free Tier. Khoản `$1.02` ở CloudWatch phát sinh từ 2 Custom Metrics của Metric Filters (`AuthzDenyCount`, `AuthzAllowCount` — `$0.30/metric/tháng`) và truy vấn CloudWatch Dashboard/Logs Insights ở Tuần 3. Sau khi chạy Cleanup Tuần 4, toàn bộ chi phí phát sinh về **`$0.00`**.

### 3.2. Ước tính Chi phí chạy 24/7 trong 1 tháng (730 giờ, `us-east-1`) & So sánh Kiến trúc

| Hạng mục (Quy mô demo 1–5 thiết bị, 2s/gói ≈ 1.3–6.5 triệu msg/tháng) | Serverless AWS IoT Core (Kiến trúc đề tài) | Tự dựng EC2 `t3.small` + Mosquitto + Nginx |
| :--- | :---: | :---: |
| Compute / Broker 24/7 | `$0.00` (Không có EC2) | `730 × $0.0208 = $15.18` |
| Lưu trữ EBS 20 GB `gp3` | `$0.00` | `20 × $0.08 = $1.60` |
| AWS IoT Core (1.3M msg + 43,800 phút kết nối) | `~$1.30 + $0.01 = $1.31` | `$0.00` |
| AWS Lambda + API Gateway HTTP API + S3 Hosting | `~$0.02` (Free Tier) | `$0.00` |
| CloudWatch Logs (Retention 7 ngày) + 2 Custom Metrics | `~$0.60` | Tự vận hành log / TLS Let's Encrypt |
| **Tổng ước tính / tháng (24/7)** | **`~$1.93 / tháng`** | **`~$16.78 / tháng`** *(đắt hơn ~8.7 lần)* |

**Các biện pháp tối ưu chi phí đã áp dụng**: (1) Kiến trúc 100% Serverless (0 EC2, 0 EBS, 0 NAT Gateway); (2) Dùng API Gateway HTTP API thay REST API (rẻ hơn ~70%); (3) Đặt CloudWatch Log Retention = 7 ngày; (4) Xóa stack CloudFormation `iot-dashboard-iac` ngay sau khi kiểm chứng Tuần 3 và chạy `cleanup-all.ps1` cuối Tuần 4.

---

## 4. Kết quả Dọn dẹp Toàn bộ Tài nguyên AWS (Commit `ee0ef4e`)

Sau khi hoàn tất kiểm thử 10/10 Test Cases, chụp ảnh chi phí và quay xong Video Demo, toàn bộ tài nguyên thủ công của Tuần 1–3 đã được dọn sạch bằng [scripts/cleanup-all.ps1](../../scripts/cleanup-all.ps1) lúc `14:34:57 01/01/2027`:
1. Xóa 2 CloudWatch Alarms, Dashboard `RealtimeIoTDashboard-Monitor`, 2 Lambda Log Groups (kèm Metric Filters).
2. Xóa API Gateway HTTP API (`lrkjli3nl3`).
3. Chuyển Custom Authorizer `iot-dashboard-authorizer` sang `INACTIVE` rồi xóa.
4. Gỡ Policy & Thing khỏi X.509 Certificate `2e730a46...`, chuyển `INACTIVE` và xóa Certificate, Policy `sensor-01-policy`, Thing `sensor-01`, Thing Group `RealtimeIoTDashboard-Devices`.
5. Xóa 2 hàm Lambda (`iot-token-issuer`, `iot-custom-authorizer` — đều trả `StatusCode: 204`).
6. Làm trống và xóa S3 Bucket `iot-dashboard-24110147-us-east-1`.
7. Kiểm tra lại `RealtimeIoTDashboard-RG`: CLI trả `"Resources": []` và Console hiển thị **`No resources.`** (`0 tài nguyên`).

- **Minh chứng Cleanup**: [w4_05_cleanup_cli_log.png](../evidence/week4/w4_05_cleanup_cli_log.png), [w4_06_resource_group_zero_after_cleanup.png](../evidence/week4/w4_06_resource_group_zero_after_cleanup.png).
- **Khả năng khôi phục trước buổi vấn đáp**: Nhờ có sẵn `infra/template.yaml` + `scripts/deploy-iac.ps1`, có thể dựng lại toàn bộ hạ tầng trong ~45 giây khi cần demo trực tiếp.

---

## 5. Bảng Lịch sử Commit & Hash Tuần 4

| STT | Commit Hash | Thời gian (UTC+07) | Nội dung chính |
| :---: | :---: | :---: | :--- |
| 1 | `0c54f4f` | `01/01/2027 13:52` | Sửa 2 lỗi nhỏ Tuần 3 (`14` tài nguyên, hash `05ed1a0`) & thêm `scripts/e2e-test.mjs` |
| 2 | `4ae3e1a` | `01/01/2027 13:53` | Thêm ảnh minh chứng kiểm thử tổng thể `w4_01` (`10/10 PASS`) và `w4_02` (2 tab Fan-out) |
| 3 | `717e105` | `01/01/2027 13:58` | Thêm ảnh minh chứng chi phí `w4_03` (`Used $1 of $50`) và `w4_04` (Console Home Cost & usage) |
| 4 | `ee0ef4e` | `01/01/2027 14:38` | Thêm `scripts/cleanup-all.ps1` và minh chứng xóa sạch `0 resources` (`w4_05`, `w4_06`) |
| 5 | *(commit cuối)* | `01/01/2027` | Che session token hết hạn trên `w4_03`, hoàn thiện `Week4_Report.md`, `Final_Report.md`, `WORKLOG.md`, `README.md` *(ghi hash thật trên form nộp bài)* |

---

## 6. Khó khăn gặp phải & Cách giải quyết (Tuần 4)

| Khó khăn | Nguyên nhân | Cách giải quyết |
| :--- | :--- | :--- |
| Trang `Billing and Cost Management -> Home` báo `You need permissions` | Chính sách SCP của AWS Academy Learner Lab giới hạn quyền `ViewBilling` | Đối chiếu chi phí bằng 2 nguồn được cấp phép: thanh `Used $1 of $50` trên AWS Academy Learner Lab (`w4_03`) và widget `Cost and usage` trên AWS Console Home (`w4_04`) |
| Script `cleanup-all.ps1` báo lỗi `AmpersandNotAllowed` trong PowerShell 5.1 | Ký tự gạch dài UTF-8 (`—`) không có BOM bị PowerShell 5.1 giải mã sai làm lệch chuỗi dấu ngoặc kép | Chuyển toàn bộ script sang thuần ASCII, kiểm tra cú pháp bằng PowerShell Parser (`PS_SYNTAX_OK`) và chạy xóa sạch thành công 7/7 bước |
| Ảnh `w4_03` ban đầu lỡ mở khung `AWS CLI: Show` hiện session token tạm thời | Bấm `Show` khi xem `AWS Details` (token tự hết hạn khi End Lab) | Thực hiện che phủ (redact) hoàn toàn vùng session token trên `w4_03_learner_lab_budget.png` trong commit hoàn thiện cuối |

---

## 7. Worklog Tuần 4 & Tuyên bố sử dụng AI

- **Tổng thời gian thực hiện Tuần 4**: `9.5 giờ` (chi tiết xem [WORKLOG.md](../../WORKLOG.md); tổng 4 tuần = **`37.0 giờ`**, mỗi tuần đều ≥ 9.0 giờ).
- **Trạng thái khai báo AI trên Form nộp bài**: **`ai_used = true`** *(khớp với bảng dưới đây)*.

| Hạng mục có AI hỗ trợ | Công cụ AI | Vai trò của sinh viên |
| :--- | :--- | :--- |
| Viết script `scripts/e2e-test.mjs` (10 Test Cases + RTT 10 lần) và `scripts/cleanup-all.ps1` | Gemini (Antigravity) | Tự khởi chạy `simulator.js`, chạy kiểm thử 10/10 PASS, tự test 2 tab trình duyệt, tự chạy cleanup xóa sạch 0 tài nguyên và chụp đủ 6 ảnh minh chứng |
| Lên kịch bản quay Video Demo 5 cảnh và sửa lỗi mã hóa PowerShell 5.1 ở `cleanup-all.ps1` | Gemini (Antigravity) | Tự quay, kiểm tra âm thanh/thời lượng, upload Video Demo lên Google Drive mở quyền xem công khai |
| Tổng hợp khung `Week4_Report.md`, `Final_Report.md`, cập nhật `WORKLOG.md` & `README.md` | Gemini (Antigravity) | Tự đối chiếu toàn bộ số liệu, chi phí, commit hash, ảnh minh chứng và chịu trách nhiệm toàn bộ nội dung báo cáo & vấn đáp |
