# Realtime In-Browser Dashboard via MQTT over WebSocket (AWS IoT Core)

Đồ án môn học **Cloud Computing (HK1 2026–2027)** — Nhóm đề tài: **Integration & IoT**.

## 1. Giới thiệu
Hệ thống giám sát cảm biến và điều khiển thiết bị IoT thời gian thực ngay trên trình duyệt web thông qua kết nối **MQTT over WebSocket (`wss://`)** tới **AWS IoT Core**. Do giới hạn của môi trường **AWS Academy Learner Lab** (không hỗ trợ Cognito và không cho phép tạo IAM Role/User mới), hệ thống sử dụng cơ chế **AWS IoT Core Custom Authorizer** kết hợp **API Gateway + AWS Lambda (JWT HMAC-SHA256)** và sử dụng duy nhất **`LabRole`**.

## 2. Kiến trúc & Công nghệ (100% Serverless — Full JavaScript / Node.js)
- **AWS IoT Core**: MQTT Broker (ATS Endpoint, `us-east-1`), Custom Authorizer (`wss://` port 443 cho Browser) và X.509 mTLS (port 8883 cho Simulated Device).
- **Amazon API Gateway (HTTP API) + AWS Lambda (Node.js 20)**: Cấp token JWT ngắn hạn (HMAC-SHA256) cho trình duyệt.
- **AWS Lambda Custom Authorizer (Node.js 20)**: Xác thực JWT khi trình duyệt `CONNECT` và trả về IoT Policy theo nguyên tắc đặc quyền tối thiểu (*Least Privilege*).
- **Amazon S3**: Static Website Hosting cho Web Dashboard (`HTML5 + Vanilla JS + MQTT.js + Chart.js`).
- **Simulated Device**: Script Node.js (`mqtt`) mô phỏng cảm biến nhiệt độ/độ ẩm và cơ cấu chấp hành (LED/Quạt) nhận lệnh điều khiển ngược + gửi ACK.
- **Giám sát & IaC**: Amazon CloudWatch Logs/Metrics và AWS CloudFormation (tham số `LabRoleArn`).

## 3. Cấu trúc thư mục
```text
CLOUDCPTF/
├── README.md
├── WORKLOG.md                   # Nhật ký công việc hàng tuần (>= 8h/tuần)
├── .gitignore                   # Chặn khóa bí mật (*.pem, *.key, .env)
├── docs/
│   ├── architecture/            # Sơ đồ Block Diagram, Sequence Diagram
│   ├── evidence/                # Ảnh chụp minh chứng theo tuần (week1..week4)
│   └── reports/                 # Báo cáo tuần và báo cáo tổng hợp
├── frontend/                    # Web Dashboard (deploy lên S3)
├── backend/
│   ├── token-issuer/            # Lambda 1: Cấp JWT qua API Gateway (Tuần 2)
│   └── custom-authorizer/       # Lambda 2: Xác thực MQTT WSS (Tuần 2)
├── device/
│   └── certs/                   # Chứng chỉ X.509 lưu cục bộ (ignored by Git)
├── infra/                       # CloudFormation template (Tuần 3)
└── scripts/                     # Script deploy & cleanup (Tuần 3)
```

## 4. Quy ước Tagging (AWS Learner Lab)
Mọi tài nguyên AWS trong dự án đều được gắn tag đồng bộ ở region **`us-east-1`**:
- `Project`: `RealtimeIoTDashboard`
- `Owner`: `24110147`

## 5. Tài liệu, Báo cáo & Video Demo
- **Video Demo (≤ 10 phút)**: [Xem trên Google Drive](https://drive.google.com/file/d/1icVjzeTdzWKhs6r5OM-sMjCVaIisUW0u/view?usp=sharing)
- **Báo cáo Tổng hợp Cuối kỳ**: [docs/reports/Final_Report.md](./docs/reports/Final_Report.md)
- **Báo cáo theo tuần**: [Tuần 1](./docs/reports/Week1_Report.md) · [Tuần 2](./docs/reports/Week2_Report.md) · [Tuần 3](./docs/reports/Week3_Report.md) · [Tuần 4](./docs/reports/Week4_Report.md)
- **Sơ đồ Kiến trúc**: [docs/architecture/architecture.md](./docs/architecture/architecture.md)
- **Nhật ký công việc (37.0 giờ / 4 tuần)**: [WORKLOG.md](./WORKLOG.md)

## 6. Triển khai lại nhanh bằng CloudFormation (IaC)
Toàn bộ 14 tài nguyên Serverless có thể dựng lại trong ~45 giây và xóa sạch sau khi bảo vệ:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-iac.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\cleanup-iac.ps1
```
