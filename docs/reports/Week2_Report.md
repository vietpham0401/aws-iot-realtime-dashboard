# Báo cáo Tuần 2 — Triển khai 4 Thành phần Cốt lõi & Kiểm thử Độc lập từng Khối

- **Môn học**: Điện toán Đám mây (Cloud Computing — Đợt 2, HK1 2026–2027)
- **GVHD**: Huỳnh Xuân Phụng
- **Sinh viên thực hiện**: `Phạm Thế Việt` — **MSSV**: `24110147` (Nhóm 1 người)
- **AWS Region**: `us-east-1` | **AWS Account ID**: `851725395539` | **IAM**: `LabRole`
- **GitHub Repository**: [https://github.com/vietpham0401/aws-iot-realtime-dashboard](https://github.com/vietpham0401/aws-iot-realtime-dashboard)

---

## 1. Mục tiêu Tuần 2
Triển khai và kiểm thử độc lập toàn bộ **4 thành phần cốt lõi** của đề tài trên **AWS Academy Learner Lab** (100% Serverless, không dùng Amazon Cognito, không tạo IAM User/Role mới):
1. **Simulated Device (`device/simulator.js`)**: Kết nối AWS IoT Core qua mTLS X.509 (cổng 8883), gửi telemetry cảm biến định kỳ và thực thi lệnh điều khiển ngược + trả `ACK`.
2. **Token Issuer (`iot-token-issuer` + API Gateway HTTP API)**: Phát hành JWT ngắn hạn (`HS256`, hạn 30 phút) cho trình duyệt.
3. **Custom Authorizer (`iot-custom-authorizer` + `iot-dashboard-authorizer`)**: Xác thực JWT khi trình duyệt kết nối MQTT over WebSocket (`wss://`) và cấp IoT Policy động theo nguyên tắc đặc quyền tối thiểu (*Least Privilege*).
4. **Web App Dashboard (`frontend/` trên S3 + MQTT.js + Chart.js)**: Đăng nhập lấy JWT, kết nối MQTT/WSS, vẽ biểu đồ thời gian thực và điều khiển ngược thiết bị kèm đo độ trễ khứ hồi (RTT).

---

## 2. Kết quả Triển khai Chi tiết trên AWS (`us-east-1`)

| Thành phần | Tài nguyên AWS / Mã nguồn | Thông số & Vai trò | Minh chứng |
| :--- | :--- | :--- | :--- |
| **Khối 1 — Simulated Device** | `device/simulator.js` (`mqtt` v5, Node.js) | Kết nối mTLS X.509 tới `aixav1al0eo5c-ats.iot.us-east-1.amazonaws.com:8883`, `clientId=sensor-01`, publish `/telemetry` mỗi 2s, nhận lệnh `/command`, gửi `ACK` về `/status` | [w2_01_simulator_mqtt_test_client.png](../evidence/week2/w2_01_simulator_mqtt_test_client.png) |
| **Khối 2 — Token Issuer Lambda** | `iot-token-issuer` (`backend/token-issuer/index.mjs`) | Runtime `Node.js 20.x` (0 thư viện ngoài, dùng `node:crypto`), gắn `LabRole`, ký JWT HS256 (TTL 1800s), xử lý CORS Preflight `OPTIONS -> 204` | [w2_02_lambda_functions_tags.png](../evidence/week2/w2_02_lambda_functions_tags.png) |
| **Khối 2 — API Gateway HTTP API** | `iot-dashboard-api` (`apis/lrkjli3nl3`) | Endpoint: `https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer`, tích hợp Lambda Proxy 2.0 | [w2_03_apigw_and_token_test.png](../evidence/week2/w2_03_apigw_and_token_test.png) |
| **Khối 3 — Custom Authorizer Lambda** | `iot-custom-authorizer` (`backend/custom-authorizer/index.mjs`) | Runtime `Node.js 20.x`, gắn `LabRole`, giải mã Base64 MQTT password, kiểm tra chữ ký JWT + `exp` + `clientId`, sinh `principalId` chuẩn `[a-zA-Z0-9]+` và IoT Policy động | [w2_02_lambda_functions_tags.png](../evidence/week2/w2_02_lambda_functions_tags.png) |
| **Khối 3 — IoT Core Authorizer** | `iot-dashboard-authorizer` (`arn:aws:iot:us-east-1:851725395539:authorizer/iot-dashboard-authorizer`) | Trạng thái **`Active`**, `signingDisabled=true`, cấp quyền gọi Lambda bằng Resource-based Policy (`aws lambda add-permission`) | [w2_04_custom_authorizer_console.png](../evidence/week2/w2_04_custom_authorizer_console.png) |
| **Khối 4 — Web App Dashboard** | `frontend/` (`index.html`, `styles.css`, `app.js`) trên S3 `iot-dashboard-24110147-us-east-1` | `MQTT.js` v5 (`protocolVersion: 4`, WSS cổng 443) + `Chart.js` v4 vẽ 30 mẫu gần nhất + nút điều khiển Quạt/LED/Chu kỳ + đo `RTT (ms)` | [w2_06_dashboard_realtime_reverse_control.png](../evidence/week2/w2_06_dashboard_realtime_reverse_control.png) |
| **Tagging & Resource Group** | `RealtimeIoTDashboard-RG` (`arn:aws:resource-groups:us-east-1:851725395539:group/RealtimeIoTDashboard-RG`) | Hiển thị đầy đủ **6/6 tài nguyên** gắn đủ 2 tag `Project=RealtimeIoTDashboard` và `Owner=24110147` | [w2_07_resource_group_week2.png](../evidence/week2/w2_07_resource_group_week2.png) |

---

## 3. Kết quả Kiểm thử Độc lập từng Khối & End-to-End cơ bản

| # | Hạng mục kiểm thử | Cách thực hiện | Kết quả thực tế ghi nhận | Trạng thái |
| :-: | :--- | :--- | :--- | :-: |
| 1 | **Simulated Device + MQTT Test Client** | Chạy `npm start`, subscribe `iot/devices/sensor-01/#` trên AWS Console, publish `{"cmdId":"test-01","action":"SET_FAN","value":"ON"}` xuống `/command` | Telemetry lên đều mỗi 2s; lúc `08:05:23` thiết bị nhận lệnh `SET_FAN=ON`, gửi `ACK` lên `/status`, nhiệt độ giảm thực tế từ `32.22°C` xuống `23.84°C` (`w2_01`) | Đạt |
| 2 | **API Gateway + Token Issuer (Case hợp lệ)** | Gửi `POST /default/iot-token-issuer` với `passcode="cloud2026"` | Trả `200 OK` kèm JWT hợp lệ, `iotEndpoint`, `authorizerName`, `clientId=web-viet24110147-a5fa39`, `expiresIn=1800` (`w2_03`) | Đạt |
| 3 | **API Gateway + Token Issuer (Case sai mật khẩu)** | Gửi `POST /default/iot-token-issuer` với `passcode="wrongpass"` | Bị từ chối `401 Unauthorized: Invalid passcode` (`w2_03`) | Đạt |
| 4 | **Custom Authorizer (`test-invoke-authorizer` — Allow)** | Gọi `aws iot test-invoke-authorizer` với JWT hợp lệ và `clientId` khớp | Trả `"isAuthenticated": true`, `principalId: "viet24110147webviet241101471cfea4"`, cấp đúng policy Least Privilege (`Subscribe/Receive` `/telemetry`, `/status`; `Publish` chỉ `/command`) (`w2_05`) | Đạt |
| 5 | **Custom Authorizer (`test-invoke-authorizer` — Deny)** | Gọi `aws iot test-invoke-authorizer` với token giả mạo `fake.jwt.token` | Trả `"isAuthenticated": false`, `principalId: "unauthorized"`, `policyDocuments: []` (`w2_05`) | Đạt |
| 6 | **Web App (S3) + MQTT/WSS + Điều khiển ngược** | Mở `http://iot-dashboard-24110147-us-east-1.s3-website-us-east-1.amazonaws.com`, đăng nhập lấy JWT, bấm `Bật Quạt (ON)` | Kết nối WSS thành công, biểu đồ Chart.js vẽ liên tục; lúc `09:03:16` lệnh `cmd-595904 (SET_FAN=ON)` nhận `ACK` với **`RTT = 649 ms`**, nhiệt độ giảm `31.57°C -> 29.62°C` (`w2_06`) | Đạt |

---

## 4. Khó khăn gặp phải & Cách giải quyết (Tuần 2)

| Khó khăn | Nguyên nhân | Cách giải quyết |
| :--- | :--- | :--- |
| `aws apigatewayv2` báo `Read timeout` trên `apigateway.us-east-1.amazonaws.com` và trang API Gateway Console trắng tinh | Định tuyến mạng ISP hiện tại nghẽn tới cụm API Gateway `us-east-1` và Brave Shields chặn script Console | Tạo Trigger API Gateway trực tiếp từ trang Lambda (`+ Add trigger`) và bật **Cloudflare WARP (1.1.1.1)** giúp toàn bộ lời gọi CLI/Fetch tới `execute-api.us-east-1` phản hồi tức thời (~300ms) |
| Web Dashboard trên S3 bấm kết nối báo `Failed to fetch`, F12 Network hiện `preflight -> 401` | Trigger tạo từ Lambda dùng route `ANY /iot-token-issuer`, nên gói CORS Preflight `OPTIONS` bị chuyển thẳng vào Lambda (không có `passcode`) và bị trả `401` | Cập nhật `backend/token-issuer/index.mjs` xử lý riêng `httpMethod === "OPTIONS"` trả `204 No Content` kèm header `Access-Control-Allow-Origin` khớp whitelist S3, đồng thời chạy `aws apigatewayv2 delete-cors-configuration` để tránh trùng header |
| Lệnh `Compress-Archive` báo thiếu `-DestinationPath` | Copy bị ngắt dòng thiếu đường dẫn file `.zip` đích | Chạy lại lệnh đầy đủ trên 1 dòng và cập nhật code Lambda bằng `aws lambda update-function-code` |

---

## 5. Worklog Tuần 2 & Tuyên bố sử dụng AI

- **Tổng thời gian thực hiện Tuần 2**: `9.5 giờ` (chi tiết xem file [WORKLOG.md](../../WORKLOG.md)).
- **Trạng thái khai báo AI trên Form nộp bài**: **`ai_used = true`** *(khớp với bảng dưới đây)*.

| Hạng mục có AI hỗ trợ | Công cụ AI | Vai trò của sinh viên |
| :--- | :--- | :--- |
| Hướng dẫn kiến trúc chi tiết 4 khối và sinh mã nguồn `simulator.js`, `iot-token-issuer`, `iot-custom-authorizer`, `frontend/` | Gemini (Antigravity) | Đọc hiểu toàn bộ luồng JWT HS256, Least Privilege Policy và MQTT over WSS; tự triển khai thật trên AWS Learner Lab |
| Gỡ lỗi mạng `Read timeout` API Gateway và lỗi CORS Preflight `OPTIONS -> 401` | Gemini (Antigravity) | Tự kiểm tra F12 Network, bật 1.1.1.1, cập nhật lại Lambda code và kiểm thử lại end-to-end thành công |
| Soạn khung báo cáo Tuần 2 & chuẩn hóa tên ảnh minh chứng | Gemini (Antigravity) | Tự chụp đủ 7 ảnh minh chứng thật, kiểm tra số liệu RTT/nhiệt độ, đối chiếu Resource Group và commit lên GitHub |
