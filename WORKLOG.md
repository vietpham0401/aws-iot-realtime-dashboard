# Nhật ký Công việc (WORKLOG)

- **Sinh viên thực hiện**: `Phạm Thế Việt` — **MSSV**: `24110147`
- **Đề tài**: Realtime In-Browser Dashboard via MQTT over WebSocket (Group: Integration & IoT)
- **GVHD**: Huỳnh Xuân Phụng
- **Yêu cầu tối thiểu**: ≥ 8 giờ/tuần, commit Git khớp ngày thực hiện.

---

## Tuần 1 — Nghiên cứu dịch vụ, Thiết kế kiến trúc & Dựng nền tảng (Foundation)

| Ngày | Nội dung công việc | Số giờ | Kết quả / Minh chứng |
| :---: | :--- | :---: | :--- |
| `11/12/2026` | Tìm hiểu yêu cầu đề tài, giới hạn AWS Learner Lab (`us-east-1`, `LabRole`, không Cognito), nguyên lý MQTT over WebSocket và Custom Authorizer | 2.5 | Ghi chú phân tích & chọn Tech Stack Node.js |
| `11/12/2026` | Thiết kế kiến trúc tổng thể, quy ước MQTT Topic/Payload, ma trận phân quyền Least Privilege, dự toán chi phí; vẽ Block Diagram & Sequence Diagram | 2.5 | `docs/architecture/architecture.md` |
| `11/12/2026` | Cài đặt AWS CLI v2, xử lý lỗi PowerShell ExecutionPolicy (`npm.ps1`), cấu hình credentials AWS Learner Lab, kiểm tra `LabRole` và IoT ATS Endpoint; khởi tạo Git repo & `.gitignore` | 1.5 | `w1_01_02_labrole_iot_endpoint.png`, commit khởi tạo |
| `11/12/2026` | Dựng nền tảng AWS: tạo S3 Static Website Hosting + Bucket Policy + upload `frontend/index.html`, tạo IoT Thing `sensor-01` + X.509 Cert + IoT Policy, gắn tag `Project`/`Owner`, tạo Resource Group | 1.5 | `w1_03`, `w1_04`, `w1_05`, `w1_05b`, `w1_06` |
| `11/12/2026` | Hoàn thiện Báo cáo Tuần 1, đối chiếu bảng khai báo AI, kiểm tra ảnh minh chứng và đẩy commit lên GitHub | 1.0 | `docs/reports/Week1_Report.md` |
| | **Tổng giờ Tuần 1** | **9.0** | **Đạt (≥ 8h)** |

---

## Tuần 2 — Triển khai 4 thành phần cốt lõi & Kiểm thử đơn vị

| Ngày | Nội dung công việc | Số giờ | Kết quả / Minh chứng |
| :---: | :--- | :---: | :--- |
| `18/12/2026` | Ôn tập cơ chế xác thực JWT HS256 (không thư viện ngoài), cấu trúc event/policy của AWS IoT Core Custom Authorizer và MQTT over WebSocket (`protocolVersion: 4`) | 2.0 | Ghi chú thiết kế chi tiết 4 khối Tuần 2 |
| `21/12/2026` | Khối 1: Cài gói `mqtt`, xây dựng và chạy `device/simulator.js` kết nối mTLS X.509 tới AWS IoT Core, kiểm thử telemetry và lệnh `SET_FAN` trên AWS MQTT Test Client | 1.5 | `device/simulator.js`, `w2_01_simulator_mqtt_test_client.png` |
| `21/12/2026` | Khối 2: Triển khai Lambda `iot-token-issuer` (`Node.js 20.x`, `LabRole`), gắn API Gateway HTTP API (`lrkjli3nl3`), xử lý lỗi mạng timeout (bật 1.1.1.1), kiểm thử `200 OK` và `401` | 2.0 | `backend/token-issuer/index.mjs`, `w2_02`, `w2_03` |
| `21/12/2026` | Khối 3: Triển khai Lambda `iot-custom-authorizer`, tạo AWS IoT Custom Authorizer `iot-dashboard-authorizer`, cấp Resource-based Policy và chạy `test-invoke-authorizer` (Allow & Deny) | 1.5 | `backend/custom-authorizer/index.mjs`, `w2_04`, `w2_05` |
| `21/12/2026` | Khối 4: Xây dựng Web Dashboard (`MQTT.js` + `Chart.js` + Điều khiển ngược + đo RTT), deploy lên S3, debug lỗi F12 CORS Preflight `OPTIONS -> 401`, test end-to-end (`RTT=649ms`), lưu Resource Group `RealtimeIoTDashboard-RG` (6 tài nguyên), hoàn thiện Báo cáo Tuần 2 & đẩy GitHub | 2.5 | `frontend/`, `w2_06`, `w2_07`, `docs/reports/Week2_Report.md` |
| | **Tổng giờ Tuần 2** | **9.5** | **Đạt (≥ 8h)** |

## Tuần 3 — Tích hợp End-to-End, Bảo mật, CloudWatch & CloudFormation IaC

| Ngày | Nội dung công việc | Số giờ | Kết quả / Minh chứng |
| :---: | :--- | :---: | :--- |
| `21/12/2026` | Đọc nhận xét Tuần 2 của GVHD, lập kế hoạch Tuần 3 chia 4 hạng mục tách commit riêng kèm hash; ôn tập CloudWatch Logs Insights, Metric Filter, Alarm và cú pháp CloudFormation không tạo IAM Role | 1.5 | Kế hoạch 4 hạng mục Tuần 3 |
| `22/12/2026` | Hạng mục 1: Xây dựng & chạy kiểm thử bảo mật âm tính (`SEC-01A` → `SEC-04`: `401`, `403`, sai chữ ký JWT, giả mạo `clientId`, vi phạm Least Privilege bị force disconnect) và đo lặp lại RTT 5 lần (`Min 911 / Avg 1061.6 / Max 1456 ms`) | 2.0 | `scripts/security-test.mjs`, `scripts/latency-bench.mjs`, `w3_01`, commit `24fefbb` |
| `22/12/2026` | Hạng mục 2: Cấu hình CloudWatch Log Retention 7 ngày + tags, tạo 2 Metric Filter (`AuthzDenyCount`, `AuthzAllowCount`), 2 CloudWatch Alarms (kích hoạt thật `In alarm`), dựng Dashboard `RealtimeIoTDashboard-Monitor` (4 widget) và truy vết 7 bản ghi `AUTHZ_` bằng Logs Insights | 2.0 | `infra/cloudwatch-dashboard.json`, `w3_02`–`w3_04`, commit `1efaa22` |
| `22/12/2026` | Hạng mục 3: Xây dựng CloudFormation `infra/template.yaml` (14 tài nguyên, dùng `LabRoleArn`) + `deploy-iac.ps1` / `cleanup-iac.ps1`; chạy thực tế Create (`CREATE_COMPLETE`) → Test API & Authorizer (`200 OK`, `isAuthenticated: true`) → Delete (`DELETE_COMPLETE`) | 2.5 | `infra/template.yaml`, `scripts/*-iac.ps1`, `w3_05`–`w3_07`, commit `88de11c` |
| `22/12/2026` | Hạng mục 4: Tổng hợp `docs/reports/Week3_Report.md` kèm Bảng Commit Hash đầy đủ, chuẩn hóa tên ảnh `w3_01`, cập nhật `WORKLOG.md`, đẩy commit cuối và nộp cổng HCMUTE | 1.0 | `docs/reports/Week3_Report.md`, `WORKLOG.md`, commit `05ed1a0` |
| | **Tổng giờ Tuần 3** | **9.0** | **Đạt (≥ 8h)** |

## Tuần 4 — Kiểm thử tổng thể, Tối ưu chi phí, Dọn tài nguyên, Báo cáo & Video Demo

| Ngày | Nội dung công việc | Số giờ | Kết quả / Minh chứng |
| :---: | :--- | :---: | :--- |
| `30/12/2026` | Đọc nhận xét Tuần 3 của GVHD, lập kế hoạch Tuần 4 theo trình tự E2E → Demo & Chi phí → Cleanup → Báo cáo Tổng kết; chuẩn bị kịch bản Video Demo 5 cảnh | 1.5 | Kế hoạch Tuần 4 & kịch bản Demo |
| `01/01/2027` | Hạng mục 1: Sửa 2 lỗi nhỏ Tuần 3 (`14` tài nguyên & hash `05ed1a0`); xây dựng & chạy `scripts/e2e-test.mjs` đạt `10/10 TEST CASES PASSED` (đo RTT 10 lần `Min 696 / Avg 756.5 / P95 920 ms`), kiểm thử 2 tab Fan-out đồng bộ mẫu `#131` | 2.5 | `scripts/e2e-test.mjs`, `w4_01`, `w4_02`, commits `0c54f4f`, `4ae3e1a` |
| `01/01/2027` | Hạng mục 2: Chụp minh chứng chi phí (`Used $1 of $50`, 5h lab, Dec 2026: CloudWatch `$1.02`, IoT/S3/API GW `$0.00`), phân tích chi phí 24/7; quay & upload Video Demo (≤ 10 phút) lên Google Drive | 2.5 | `w4_03`, `w4_04`, commit `717e105`, link Video Demo |
| `01/01/2027` | Hạng mục 3: Viết & xử lý lỗi mã hóa PowerShell 5.1 cho `scripts/cleanup-all.ps1`; chạy dọn sạch 7/7 nhóm tài nguyên AWS, xác minh Resource Group còn `0 resources` | 1.0 | `scripts/cleanup-all.ps1`, `w4_05`, `w4_06`, commit `ee0ef4e` |
| `01/01/2027` | Hạng mục 4: Che session token hết hạn trên `w4_03`, hoàn thiện `Week4_Report.md`, `Final_Report.md`, cập nhật `WORKLOG.md`, `README.md` và nộp bài cuối khóa | 2.0 | `docs/reports/Week4_Report.md`, `Final_Report.md`, `WORKLOG.md` |
| | **Tổng giờ Tuần 4** | **9.5** | **Đạt (≥ 8h) · Tổng 4 tuần: 37.0 giờ** |
