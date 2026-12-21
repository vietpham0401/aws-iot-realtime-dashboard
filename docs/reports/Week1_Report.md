# Báo cáo Tuần 1 — Realtime In-Browser Dashboard via MQTT over WebSocket

- **Môn học**: Điện toán Đám mây (Cloud Computing — Đợt 2, HK1 2026–2027)
- **GVHD**: Huỳnh Xuân Phụng
- **Sinh viên thực hiện**: `Phạm Thế Việt` — **MSSV**: `24110147`
- **AWS Region**: `us-east-1` | **AWS Account ID**: `851725395539`
- **GitHub Repository**: [https://github.com/vietpham0401/aws-iot-realtime-dashboard](https://github.com/vietpham0401/aws-iot-realtime-dashboard)

---

## 1. Phân tích đề tài & Phạm vi Phase 1

### 1.1. Mục tiêu
Xây dựng hệ thống giám sát cảm biến và điều khiển thiết bị IoT thời gian thực trên trình duyệt web bằng giao thức **MQTT over WebSocket (`wss://`)** kết nối tới **AWS IoT Core** (sử dụng **Custom Authorizer**, không dùng Cognito).

### 1.2. Đối chiếu với giới hạn AWS Learner Lab

| Ràng buộc | Giới hạn Learner Lab | Thiết kế dự án (Serverless) | Đạt |
| :--- | :--- | :--- | :---: |
| Region | `us-east-1` / `us-west-2` | `us-east-1` | ✔ |
| IAM | Chỉ dùng `LabRole` / `LabInstanceProfile`, không tạo Role/User mới | Dùng duy nhất `LabRole` + Lambda Resource-based Policy | ✔ |
| Dịch vụ bắt buộc | IoT Core (Custom Authorizer), Lambda, S3, API Gateway (không Cognito) | Sử dụng đầy đủ 4 dịch vụ + Custom Authorizer | ✔ |
| EC2 / vCPU / EBS | ≤ 9 EC2 (nano–large), ≤ 32 vCPU, ≤ 100 GB EBS | 0 EC2, 0 EBS (100% Serverless) | ✔ |
| Tagging | Gắn tag `Project` và `Owner` | `Project=RealtimeIoTDashboard`, `Owner=24110147` | ✔ |

---

## 2. Nghiên cứu Dịch vụ AWS & Lựa chọn Công nghệ

| Dịch vụ / Công cụ | Vai trò trong hệ thống | Lý do lựa chọn |
| :--- | :--- | :--- |
| **AWS IoT Core** | MQTT Broker, IoT Thing `sensor-01`, Custom Authorizer | Đáp ứng đề tài; tách biệt xác thực mTLS (thiết bị) và WSS Custom Authorizer (trình duyệt) |
| **Amazon API Gateway (HTTP API)** | Cung cấp endpoint `POST /auth/token` + CORS | Rẻ và gọn hơn REST API, bảo vệ tầng cấp token cho web tĩnh |
| **AWS Lambda (Node.js 20)** | 2 hàm: `iot-token-issuer` và `iot-custom-authorizer` | Dùng module `crypto` có sẵn ký/xác minh JWT HMAC-SHA256, không cần thư viện ngoài |
| **Amazon S3** | Static Website Hosting cho Web Dashboard | Không cần EC2/Nginx, chi phí gần như 0 |
| **Node.js + MQTT.js + Chart.js** | Đồng bộ 1 ngôn ngữ cho Simulator, Lambda và Frontend | Dễ kiểm thử, bảo trì và giải thích toàn bộ mã nguồn khi vấn đáp |
| **CloudWatch & CloudFormation** | Giám sát log/metric và tự động hóa IaC (Tuần 3) | Dễ truy vết lỗi Custom Authorizer và dựng/xóa hạ tầng nhanh |

---

## 3. Thiết kế Kiến trúc, MQTT Topic & Dự toán Chi phí

- **Sơ đồ khối (Block Diagram)** và **Sơ đồ luồng hoạt động (Sequence Diagram)**: xem [docs/architecture/architecture.md](../architecture/architecture.md) (GitHub tự động render sơ đồ Mermaid trực tiếp).
- **Thiết kế Topic**:
  - `iot/devices/sensor-01/telemetry` (Device Publish -> Browser Subscribe)
  - `iot/devices/sensor-01/command` (Browser Publish -> Device Subscribe)
  - `iot/devices/sensor-01/status` (Device Publish ACK -> Browser Subscribe)
- **Dự toán chi phí 4 tuần trên Learner Lab**: Dưới `$0.20` (do 100% Serverless, không chạy EC2 24/7).

---

## 4. Kết quả Dựng Nền Tảng (Foundation) trên AWS Learner Lab

| Tài nguyên | Tên / Định danh | Trạng thái | Minh chứng |
| :--- | :--- | :---: | :--- |
| IAM Role có sẵn | `LabRole` (`arn:aws:iam::851725395539:role/LabRole`) | Đã kiểm tra | [w1_01_02_labrole_iot_endpoint.png](../evidence/week1/w1_01_02_labrole_iot_endpoint.png) |
| IoT Core ATS Endpoint | `aixav1al0eo5c-ats.iot.us-east-1.amazonaws.com` | Đã lấy | [w1_01_02_labrole_iot_endpoint.png](../evidence/week1/w1_01_02_labrole_iot_endpoint.png) |
| Amazon S3 Static Website | `iot-dashboard-24110147-us-east-1` / `http://iot-dashboard-24110147-us-east-1.s3-website-us-east-1.amazonaws.com` | Đang hoạt động | [w1_03](../evidence/week1/w1_03_s3_bucket_hosting_tags.png), [w1_04](../evidence/week1/w1_04_s3_website_live.png) |
| IoT Thing + Cert + Policy | `sensor-01` (`arn:aws:iot:us-east-1:851725395539:thing/sensor-01`) / `sensor-01-policy` / Thing Group `RealtimeIoTDashboard-Devices` | Đã tạo & gắn | [w1_05](../evidence/week1/w1_05_iot_thing_cert_policy.png), [w1_05b](../evidence/week1/w1_05b_iot_cert_policy.png) |
| AWS Resource Group | `RealtimeIoTDashboard-RG` (lọc tag `Project=RealtimeIoTDashboard` — 2 tài nguyên) | Đã kiểm tra | [w1_06_resource_group_tags.png](../evidence/week1/w1_06_resource_group_tags.png) |

---

## 5. Khó khăn gặp phải & Cách giải quyết (Tuần 1)

| Khó khăn | Nguyên nhân | Cách giải quyết |
| :--- | :--- | :--- |
| PowerShell chặn chạy `npm -v` (`UnauthorizedAccess`) | Execution Policy mặc định của Windows chặn script `.ps1` | Chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `aws --version` không nhận sau khi cài bằng `winget` | Cửa sổ PowerShell cũ chưa nạp lại biến môi trường `PATH` | Đóng và mở lại PowerShell mới |
| `aws sts get-caller-identity` báo `NoCredentials` | File `~/.aws/credentials` chưa lưu đúng tên hoặc định dạng | Kiểm tra thư mục `.aws` và lưu đúng file `credentials` (không đuôi `.txt`) |
| Tạo nhầm tên S3 Bucket (`22110147` thay vì `24110147`) | Gõ nhầm biến `$MSSV`; S3 không hỗ trợ đổi tên trực tiếp | Xóa bucket cũ bằng `aws s3 rb --force` và tạo lại bucket `iot-dashboard-24110147-us-east-1` |
| `git push` báo lỗi HTTP `400` | `origin` ban đầu trỏ nhầm vào URL mẫu chứa ký tự `<...>` | Cập nhật đúng URL thật bằng `git remote set-url origin` rồi push lại |
 
---

## 6. Worklog Tuần 1 & Tuyên bố sử dụng AI

- **Tổng thời gian thực hiện Tuần 1**: `9.0 giờ` (chi tiết xem file `WORKLOG.md`).
- **Trạng thái khai báo AI trên Form nộp bài**: **`ai_used = true`** *(khớp với bảng dưới đây)*.

| Hạng mục có AI hỗ trợ | Công cụ AI | Vai trò của sinh viên |
| :--- | :--- | :--- |
| Phân tích yêu cầu, gợi ý kiến trúc Serverless & thiết kế sơ đồ Mermaid | Gemini / Antigravity | Đọc hiểu, rà soát ràng buộc Learner Lab, tự vẽ/chỉnh sửa sơ đồ |
| Hướng dẫn sửa lỗi PowerShell, cài AWS CLI và tạo khung cấu trúc dự án | Gemini / Antigravity | Tự thực thi lệnh, cấu hình AWS Learner Lab, tạo tài nguyên thật và chụp minh chứng |
| Khung mẫu báo cáo Tuần 1 | Gemini / Antigravity | Điền số liệu thật, đối chiếu ảnh minh chứng và chịu trách nhiệm toàn bộ nội dung |
