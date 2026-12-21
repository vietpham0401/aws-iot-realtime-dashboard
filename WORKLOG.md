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
*(Cập nhật trong Tuần 3)*

## Tuần 4 — Kiểm thử tổng thể, Tối ưu chi phí, Dọn tài nguyên, Báo cáo & Video Demo
*(Cập nhật trong Tuần 4)*
