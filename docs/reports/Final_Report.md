# BÁO CÁO TỔNG KẾT ĐỒ ÁN MÔN HỌC ĐIỆN TOÁN ĐÁM MÂY

**TRƯỜNG ĐẠI HỌC SƯ PHẠM KỸ THUẬT TP. HỒ CHÍ MINH (HCMUTE)**  
**KHOA CÔNG NGHỆ THÔNG TIN**

- **Tên đề tài**: **Realtime In-Browser Dashboard via MQTT over WebSocket** *(Group: Integration & IoT)*
- **Học kỳ**: Học kỳ 1, Năm học 2026–2027 (Đợt 2)
- **Giảng viên hướng dẫn (GVHD)**: Huỳnh Xuân Phụng
- **Sinh viên thực hiện**: Phạm Thế Việt — **MSSV**: `24110147` *(Nhóm 1 sinh viên)*
- **Môi trường triển khai**: AWS Academy Learner Lab · Region: `us-east-1` · Account ID: `851725395539` · IAM: `LabRole`
- **Mã nguồn (GitHub)**: https://github.com/vietpham0401/aws-iot-realtime-dashboard
- **Video Demo (≤ 10 phút)**: https://drive.google.com/file/d/1icVjzeTdzWKhs6r5OM-sMjCVaIisUW0u/view?usp=sharing

---

## 1. Giới thiệu

### 1.1. Bối cảnh và lý do chọn đề tài
Trong các hệ thống giám sát và điều khiển IoT hiện đại, người vận hành cần xem dữ liệu cảm biến cập nhật theo thời gian thực ngay trên trình duyệt web và gửi lệnh điều khiển ngược xuống thiết bị với độ trễ thấp. Nếu sử dụng HTTP Polling truyền thống sẽ gây lãng phí băng thông, tăng chi phí API Gateway và có độ trễ cao; còn nếu tự dựng máy chủ MQTT Broker (như Mosquitto) trên EC2 lại phải tự lo bảo mật TLS, mở rộng kết nối và tốn chi phí chạy máy ảo 24/7.

**AWS IoT Core** cung cấp sẵn MQTT Broker được quản lý hoàn toàn và hỗ trợ **MQTT over WebSocket (`wss://`)** trên cổng 443 cho trình duyệt. Tuy nhiên, trong môi trường **AWS Academy Learner Lab**, dịch vụ Amazon Cognito không khả dụng và sinh viên bị cấm tạo IAM User/Role mới. Đề tài này giải quyết bài toán trên bằng kiến trúc **100% Serverless** sử dụng **AWS IoT Core Custom Authorizer** kết hợp **API Gateway + AWS Lambda (JWT HS256)** và **Amazon S3 Static Website Hosting**.

### 1.2. Mục tiêu (Phase 1 — 4 tuần)
1. Xây dựng **Simulated Device** (`device/simulator.js`) kết nối AWS IoT Core bằng chứng chỉ **X.509 mTLS (cổng 8883)**, gửi dữ liệu cảm biến vật lý thực tế và thực thi lệnh điều khiển ngược kèm phản hồi `ACK`.
2. Xây dựng luồng xác thực thay thế Cognito gồm **API Gateway + Lambda `iot-token-issuer`** phát hành JWT ngắn hạn (`HS256`) và **AWS IoT Custom Authorizer + Lambda `iot-custom-authorizer`** cấp IoT Policy động theo nguyên tắc đặc quyền tối thiểu (*Least Privilege*).
3. Xây dựng **Web Dashboard** (`MQTT.js` + `Chart.js`) host trên **Amazon S3**, hiển thị biểu đồ thời gian thực, hỗ trợ nhiều trình duyệt xem song song (Fan-out) và điều khiển ngược thiết bị kèm đo độ trễ khứ hồi (RTT).
4. Thiết lập giám sát tập trung với **Amazon CloudWatch** (Log Retention 7 ngày, Logs Insights truy vết `AUTHZ_ALLOW`/`AUTHZ_DENY`, Metric Filters, Alarms, Dashboard 4 widget) và tự động hóa hạ tầng bằng **AWS CloudFormation (IaC)**.
5. Kiểm thử tổng thể **10/10 Test Cases**, phân tích độ trễ & chi phí, dọn dẹp sạch tài nguyên về `0` cuối khóa.

### 1.3. Phạm vi và Đối chiếu Giới hạn AWS Learner Lab

| Ràng buộc Learner Lab | Giới hạn cho phép | Thiết kế & Thực hiện của Đồ án | Đạt |
| :--- | :--- | :--- | :---: |
| Dịch vụ bắt buộc | IoT Core (Custom Authorizer), Lambda, S3, API Gateway; không Cognito | Đầy đủ 4 dịch vụ + Custom Authorizer + CloudWatch + CloudFormation | ✔ |
| Region | `us-east-1` hoặc `us-west-2` | Cố định `us-east-1` (N. Virginia) | ✔ |
| IAM | Chỉ dùng `LabRole`/`LabInstanceProfile`, cấm tạo IAM Role/User mới | Dùng duy nhất `arn:aws:iam::851725395539:role/LabRole` + Lambda Resource-based Policy | ✔ |
| EC2 / vCPU / EBS | ≤ 9 EC2 (nano–large), ≤ 32 vCPU, ≤ 100 GB EBS | **0 EC2, 0 vCPU, 0 EBS** (100% Serverless) | ✔ |
| Tagging & Cleanup | Gắn tag `Project`/`Owner`, dọn tài nguyên cuối khóa | Tag `Project=RealtimeIoTDashboard`, `Owner=24110147`; Cleanup về `0 resources` | ✔ |

### 1.4. Tiến độ Thực hiện 4 Tuần

| Tuần | Thời gian | Nội dung chính | Số giờ | Kết quả |
| :---: | :---: | :--- | :---: | :---: |
| **Tuần 1** | `11/12/2026` | Nghiên cứu dịch vụ, thiết kế kiến trúc & sơ đồ, dựng nền tảng S3 Website, IoT Thing `sensor-01`, X.509, IoT Policy, Resource Group | 9.0 | Đạt (6 ảnh) |
| **Tuần 2** | `18–21/12/2026` | Triển khai 4 khối lõi (`simulator.js`, `iot-token-issuer` + API Gateway, `iot-custom-authorizer` + IoT Authorizer, Web Dashboard `MQTT.js` + `Chart.js`) | 9.5 | Đã duyệt (7 ảnh) |
| **Tuần 3** | `21–22/12/2026` | Kiểm thử bảo mật âm tính (`5/5 PASS`), đo RTT 5 lần, CloudWatch (Retention 7d, Logs Insights, 2 Alarms, Dashboard), CloudFormation IaC 14 tài nguyên (Create→Test→Delete) | 9.0 | Đã duyệt (7 ảnh, 4 commits) |
| **Tuần 4** | `30/12/2026 – 01/01/2027` | Sửa 2 lỗi nhỏ W3, tổng kiểm thử 10/10 E2E Test Cases + RTT 10 lần, quay Video Demo, báo cáo chi phí, dọn sạch 0 tài nguyên & viết Báo cáo Tổng kết | 9.5 | Hoàn tất (6 ảnh) |
| | | **Tổng cộng 4 tuần** | **37.0** | **Mỗi tuần ≥ 9.0h** |

---

## 2. Thiết kế và Triển khai

### 2.1. Dịch vụ AWS & Công nghệ sử dụng (Full JavaScript / Node.js)

| Dịch vụ / Công cụ | Vai trò cụ thể |
| :--- | :--- |
| **AWS IoT Core** (`aixav1al0eo5c-ats.iot.us-east-1.amazonaws.com`) | MQTT Broker, IoT Thing `sensor-01`, Thing Group `RealtimeIoTDashboard-Devices`, X.509 Policy `sensor-01-policy`, Custom Authorizer `iot-dashboard-authorizer` |
| **AWS Lambda (`Node.js 20.x`, `LabRole`)** | 2 hàm không thư viện ngoài (dùng `node:crypto`): `iot-token-issuer` (ký JWT HS256, xử lý CORS `OPTIONS`) và `iot-custom-authorizer` (xác minh JWT, cấp IoT Policy động) |
| **Amazon API Gateway (HTTP API)** | Endpoint `https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer` tích hợp Lambda Proxy 2.0 |
| **Amazon S3** | Static Website Hosting (`iot-dashboard-24110147-us-east-1`) phục vụ `index.html`, `styles.css`, `app.js` |
| **Amazon CloudWatch** | Log Groups (Retention 7 ngày), Logs Insights, 2 Metric Filters (`AuthzDenyCount`, `AuthzAllowCount`), 2 Alarms, Dashboard `RealtimeIoTDashboard-Monitor` (4 widget) |
| **AWS CloudFormation** | `infra/template.yaml` mô tả trọn gói **14 tài nguyên Serverless** dùng tham số `LabRoleArn` & `StackSuffix=iac` |
| **Client & Device Stack** | Node.js `mqtt` v5 (`simulator.js`, `e2e-test.mjs`), trình duyệt `MQTT.js` v5 (`protocolVersion: 4`, WSS cổng 443) + `Chart.js` v4 |

### 2.2. Kiến trúc Tổng thể & Luồng Hoạt động
Xem chi tiết sơ đồ **Block Diagram** và **Sequence Diagram** (render trực tiếp trên GitHub) tại [docs/architecture/architecture.md](../architecture/architecture.md).

**Tóm tắt 3 luồng hoạt động chính**:
1. **Luồng Xác thực (Không Cognito)**: Trình duyệt tải Web App từ S3 → gửi `POST` (username, passcode, deviceId) tới API Gateway → `iot-token-issuer` xác minh passcode bằng `crypto.timingSafeEqual` và ký JWT HS256 (TTL 1800s, chứa `clientId` duy nhất & `allowedDevices`) → Trình duyệt mở `wss://<endpoint>/mqtt?x-amz-customauthorizer-name=iot-dashboard-authorizer` truyền JWT qua trường MQTT `password` → AWS IoT Core gọi `iot-custom-authorizer` xác minh chữ ký/hạn dùng/`clientId`, sinh `principalId` chuẩn `[a-zA-Z0-9]+` và cấp **IoT Policy động**.
2. **Luồng Telemetry Thời gian thực**: `device/simulator.js` kết nối mTLS X.509 cổng 8883, mô phỏng nhiệt độ tăng khi `FAN=OFF` và giảm dần về ~23°C khi `FAN=ON`, gửi JSON định kỳ lên `iot/devices/sensor-01/telemetry` → IoT Core đẩy tức thời qua WebSocket tới tất cả trình duyệt đang subscribe để vẽ biểu đồ `Chart.js`.
3. **Luồng Điều khiển Ngược + ACK**: Người dùng bấm nút (`SET_FAN`, `SET_LED`, `SET_INTERVAL`) → Trình duyệt publish lên `iot/devices/sensor-01/command` kèm `cmdId` và `sentAt` → Thiết bị nhận lệnh, cập nhật trạng thái ngay và gửi `ACK` về `iot/devices/sensor-01/status` → Trình duyệt hiển thị xác nhận và tính **`RTT = receivedAt - sentAt (ms)`**.

### 2.3. Thiết kế Phân quyền Đặc quyền Tối thiểu (Least Privilege) & Bảo mật

| Lớp | Biện pháp bảo mật đã triển khai và kiểm chứng |
| :--- | :--- |
| **Tách quyền Thiết bị vs Trình duyệt** | Thiết bị (`sensor-01-policy`, mTLS X.509) chỉ được `Publish` `/telemetry`, `/status` và `Subscribe` `/command`. Trình duyệt (Custom Authorizer) chỉ được `Subscribe/Receive` `/telemetry`, `/status` và `Publish` `/command` — **cấm trình duyệt giả mạo publish `/telemetry`** (đã chứng minh bị force disconnect ở `SEC-04` / `TC08`). |
| **Chống đánh cắp & giả mạo Token** | JWT HS256 có thời hạn ngắn (`1800s`), kiểm tra chữ ký bằng `crypto.timingSafeEqual`, ràng buộc chặt `claims.clientId === mqtt.clientId` (chống dùng trộm JWT sang `clientId` khác). |
| **Không lưu bí mật ở Frontend / Git** | `frontend/` không chứa `JWT_SECRET` hay mật khẩu; `.gitignore` chặn tuyệt đối `*.pem`, `*.key`, `*.crt`, `.env`, `device/certs/*`, `node_modules/`. |
| **IAM & Resource-based Policy** | Dùng duy nhất `LabRole`; cấp quyền API Gateway & IoT Core gọi Lambda bằng `AWS::Lambda::Permission`, không dùng Access Key cứng trong mã nguồn. |
| **CORS chặt chẽ** | Lambda `iot-token-issuer` tự xử lý `OPTIONS -> 204` và chỉ trả `Access-Control-Allow-Origin` khớp whitelist S3 Website / localhost. |

### 2.4. Tự động hóa Hạ tầng với AWS CloudFormation (`infra/template.yaml`)
Template quản lý trọn gói **14 tài nguyên**: `DashboardBucket` (1), `DashboardBucketPolicy` (2), `TokenIssuerLogGroup` & `CustomAuthorizerLogGroup` retention 7 ngày (3–4), `TokenIssuerFunction` & `CustomAuthorizerFunction` (5–6), `HttpApi` (7), `TokenIssuerIntegration` (8), `TokenPostRoute` & `TokenOptionsRoute` (9–10), `DefaultStage` (11), `ApiGatewayInvokePermission` (12), `IotCustomAuthorizer` (13), `IotAuthorizerInvokePermission` (14). Đã kiểm chứng toàn bộ vòng đời `deploy-iac.ps1` (`CREATE_COMPLETE`, 5 Outputs) → kiểm thử API `200 OK` & `test-invoke-authorizer` (`isAuthenticated: true`) → `cleanup-iac.ps1` (`DELETE_COMPLETE`).

---

## 3. Kết quả và Thảo luận

### 3.1. Kết quả Tổng Kiểm thử End-to-End (10/10 Test Cases Đạt)
Xem chi tiết bảng kết quả 10/10 Test Cases (`TC01` → `TC10`) trong [Week4_Report.md](./Week4_Report.md#2-kết-quả-tổng-kiểm-thử-end-to-end-1010-test-cases--100-đạt) và ảnh minh chứng [w4_01](../evidence/week4/w4_01_e2e_10_test_cases.png), [w4_02](../evidence/week4/w4_02_multi_tab_fanout_live.png). Toàn bộ **10/10 kịch bản đều Đạt**, không bỏ sót kịch bản nào.

### 3.2. Phân tích Độ trễ End-to-End MQTT (Reverse Control RTT)

| Đợt đo | Số mẫu | Điều kiện mạng | Min (ms) | Avg (ms) | P95 / Max (ms) |
| :--- | :---: | :--- | :---: | :---: | :---: |
| Tuần 2 (Trình duyệt S3) | 1 | VN → WARP 1.1.1.1 → `us-east-1` | 649 | 649.0 | 649 |
| Tuần 3 (`latency-bench.mjs`) | 5 | VN → WARP 1.1.1.1 → `us-east-1` | 911 | 1061.6 | 1456 |
| Tuần 4 (`e2e-test.mjs` — `TC09`) | 10 | VN → WARP 1.1.1.1 → `us-east-1` | **696** | **756.5** | **920 / 920** |

**Nhận xét**:
- Một chu trình điều khiển ngược hoàn chỉnh đi qua **4 chặng mạng** (`Browser VN → AWS IoT Core us-east-1 → Device VN → AWS IoT Core us-east-1 → Browser VN`, tương đương 2 vòng xuyên Thái Bình Dương). Với RTT trung bình `756.5 ms` ở đợt đo 10 lần, độ trễ một chiều trung bình mỗi chặng chỉ khoảng **`~189 ms`** — rất ổn định cho giám sát và điều khiển IoT qua Internet công cộng.
- Sự chênh lệch giữa đợt Tuần 3 (`Avg 1061.6 ms`) và Tuần 4 (`Avg 756.5 ms`) phản ánh biến động định tuyến mạng quốc tế theo khung giờ, khẳng định giá trị của việc đo lặp lại nhiều lần thay vì chỉ dựa trên một mẫu đơn lẻ.

### 3.3. So sánh Kiến trúc Serverless (AWS IoT Core) vs Tự dựng (EC2 + Mosquitto)

| Tiêu chí | AWS IoT Core + Custom Authorizer (Đồ án) | Tự dựng EC2 + Mosquitto + Nginx |
| :--- | :--- | :--- |
| **Vận hành & TLS** | Dịch vụ quản lý sẵn, TLS 1.2/1.3 & WSS cổng 443 mặc định | Tự cài đặt, tự gia hạn chứng chỉ TLS, tự cấu hình Nginx WebSocket proxy |
| **Xác thực & Phân quyền** | Tách biệt X.509 mTLS (thiết bị) & Custom Authorizer JWT động (trình duyệt) | Tự viết plugin ACL/Auth cho Mosquitto |
| **Khả năng mở rộng Fan-out** | Tự động mở rộng hàng nghìn kết nối đồng thời | Giới hạn bởi RAM/CPU của 1 máy EC2 (Single Point of Failure) |
| **Giám sát** | Tích hợp sẵn CloudWatch Logs/Metrics/Alarms | Phải tự cài thêm Prometheus/Grafana hoặc CloudWatch Agent |
| **Chi phí chạy 24/7 (1–5 thiết bị)** | **`~$1.93 / tháng`** (0 EC2, trả theo lượng gói tin) | **`~$16.78 / tháng`** (EC2 `t3.small` + 20 GB `gp3` chạy 24/7) |

### 3.4. Báo cáo Chi phí Cuối khóa & Dọn dẹp Tài nguyên
- **Thực tế 4 tuần trên Learner Lab**: `Used $1 of $50` (tổng thời gian Lab `05:00:00`), trong đó tháng 12/2026: **CloudWatch = `$1.02`** (2 Custom Metrics từ Metric Filter & Dashboard/Logs Insights), còn **IoT Core = `$0.00`**, **S3 = `$0.00`**, **API Gateway = `$0.00`**, **Lambda = `$0.00`**; tháng 01/2027 = **`$0.00`**.
- **Cleanup cuối khóa**: Đã chạy `scripts/cleanup-all.ps1` xóa sạch toàn bộ tài nguyên (CloudWatch, API Gateway, IoT Custom Authorizer, Cert/Policy/Thing/ThingGroup, 2 Lambda, S3 Bucket). AWS Resource Group `RealtimeIoTDashboard-RG` xác nhận **`0 resources`** ([w4_06](../evidence/week4/w4_06_resource_group_zero_after_cleanup.png)).

### 3.5. Tổng hợp Khó khăn Thực tế & Cách Giải quyết (4 Tuần)

| Tuần | Khó khăn gặp phải | Nguyên nhân | Cách giải quyết |
| :-: | :--- | :--- | :--- |
| W1 | PowerShell chặn `npm -v` (`UnauthorizedAccess`) | Execution Policy mặc định chặn `.ps1` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| W1 | `aws sts` báo `NoCredentials`; tạo nhầm bucket `22110147` | File `credentials` bị đuôi `.txt`; gõ nhầm MSSV | Lưu đúng `~/.aws/credentials`; xóa bucket cũ bằng `aws s3 rb --force` tạo lại `24110147` |
| W2 | `aws apigatewayv2` bị `Read timeout`, Console API Gateway trắng trang | ISP nghẽn tuyến tới `apigateway.us-east-1` & Brave Shields chặn script | Tạo trigger từ trang Lambda & bật **Cloudflare WARP (1.1.1.1)** |
| W2 | Web S3 gọi API bị `Failed to fetch`, F12 hiện `preflight -> 401` | Route `ANY` chuyển gói `OPTIONS` thẳng vào Lambda không có `passcode` | Thêm handler `OPTIONS -> 204` + whitelist S3 trong Lambda & `delete-cors-configuration` |
| W3 | CloudFormation inline `ZipFile` lỗi nếu dùng ESM `import` | Inline `ZipFile` trên Node.js 20 lưu thành `index.js` (CommonJS) | Viết mã inline dạng CommonJS (`require("crypto")`, `exports.handler`) dưới 4 KB |
| W4 | Trang Billing Home báo `You need permissions`; lỗi PowerShell 5.1 ở `cleanup-all.ps1`; ảnh `w4_03` lộ session token tạm | SCP Learner Lab chặn `ViewBilling`; ký tự `—` UTF-8 không BOM; mở `AWS CLI: Show` | Đối chiếu qua Console Home + Learner Lab Budget; chuyển script sang thuần ASCII; che (redact) vùng token hết hạn trên `w4_03` |

---

## 4. Kết luận & Hướng Phát triển

### 4.1. Kết luận & Hạn chế
Đồ án đã hoàn thành đầy đủ **Phase 1** với 4 sản phẩm cốt lõi vận hành thật 100% trên AWS Learner Lab (`us-east-1`, `LabRole`, không dùng Cognito), đạt **10/10 Test Cases**, giám sát CloudWatch trực quan, tự động hóa IaC bằng CloudFormation (14 tài nguyên), chi phí cực thấp (`$1.02` chủ yếu ở CloudWatch custom metric, `$0.00` ở toàn bộ tầng IoT/Serverless) và đã dọn sạch về `0 resources` cuối khóa.

**Hạn chế hiện tại**: Website tĩnh S3 dùng HTTP (chưa đặt sau CloudFront HTTPS); danh sách người dùng và thiết bị mới dừng ở cấu hình biến môi trường (1 thiết bị `sensor-01`); chưa lưu trữ lịch sử dữ liệu cảm biến dài hạn.

### 4.2. Lộ trình Mở rộng (Path to Large-Scale Special Topic)
- **Phase 2 (Multi-user với phân quyền mức thiết bị)**: Lưu ánh xạ `userId → allowedDevices` trong **Amazon DynamoDB**; `iot-token-issuer` tra cứu bảng này để nhúng danh sách thiết bị vào JWT, còn `iot-custom-authorizer` sinh IoT Policy động theo từng thiết bị (mã nguồn hiện tại đã thiết kế sẵn mảng `allowedDevices` để tái sử dụng nguyên vẹn).
- **Phase 3 (Lưu trữ & phân tích lịch sử)**: Gắn thêm **AWS IoT Rule** lọc `SELECT * FROM 'iot/devices/+/telemetry'` đẩy thẳng vào DynamoDB / S3 Data Lake (Athena/QuickSight) mà **không cần sửa mã thiết bị hay Web Dashboard**.
- **Hướng nghiên cứu (End-to-End MQTT Latency)**: Đo so sánh hệ thống giữa nhiều Region (`us-east-1` vs `ap-southeast-1`), QoS 0 vs QoS 1, kích thước payload và mTLS vs WSS ở mật độ 10–100 thiết bị đồng thời.

### 4.3. Tính sẵn có của Dữ liệu
- **GitHub Repository (Public)**: https://github.com/vietpham0401/aws-iot-realtime-dashboard *(gồm toàn bộ mã nguồn, CloudFormation template, 26 ảnh minh chứng 4 tuần và 4 báo cáo tuần)*.
- **Video Demo (≤ 10 phút)**: https://drive.google.com/file/d/1icVjzeTdzWKhs6r5OM-sMjCVaIisUW0u/view?usp=sharing.

### 4.4. Tuyên bố Sử dụng Công cụ AI
Sinh viên có sử dụng công cụ AI (**Gemini / Antigravity — Gemini 4 Neon**) xuyên suốt 4 tuần để tham khảo thiết kế kiến trúc Serverless, sinh mã nguồn mẫu (Node.js Lambda, `simulator.js`, `frontend/`, script kiểm thử/cleanup, template CloudFormation) và soạn khung báo cáo. Toàn bộ việc triển khai thật trên AWS Academy Learner Lab, gỡ lỗi mạng/CORS/PowerShell, kiểm thử 10/10 Test Cases, quay Video Demo, dọn tài nguyên, chụp 26 ảnh minh chứng và tách commit đẩy lên GitHub đều do sinh viên trực tiếp thực hiện, rà soát và chịu trách nhiệm hoàn toàn khi bảo vệ vấn đáp.

---

## TÀI LIỆU THAM KHẢO
1. Amazon Web Services, *AWS IoT Core Developer Guide — Custom Authentication & MQTT over WebSocket*. https://docs.aws.amazon.com/iot/latest/developerguide/custom-authentication.html
2. Amazon Web Services, *AWS Lambda Developer Guide (Node.js 20.x)*. https://docs.aws.amazon.com/lambda/
3. Amazon Web Services, *Amazon API Gateway HTTP APIs Developer Guide*. https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api.html
4. Amazon Web Services, *Amazon CloudWatch & AWS CloudFormation User Guides*. https://docs.aws.amazon.com/cloudwatch/ · https://docs.aws.amazon.com/cloudformation/
5. MQTT.js & Chart.js Official Documentation. https://github.com/mqttjs/MQTT.js · https://www.chartjs.org/docs/

---

## PHỤ LỤC A: CHÚ THÍCH THUẬT NGỮ

| Thuật ngữ | Giải thích ngắn gọn |
| :--- | :--- |
| **MQTT (Pub/Sub)** | Giao thức nhắn tin nhẹ theo mô hình Publish/Subscribe qua trung gian Broker, tối ưu cho IoT |
| **MQTT over WebSocket (`wss://`)** | Bọc gói MQTT bên trong kết nối WebSocket mã hóa TLS cổng 443 để trình duyệt web kết nối trực tiếp tới Broker |
| **mTLS (Mutual TLS) & X.509** | Xác thực hai chiều bằng chứng chỉ số X.509 dùng cho thiết bị IoT (`sensor-01`) trên cổng 8883 |
| **IoT Custom Authorizer** | Cơ chế cho phép lập trình viên dùng hàm Lambda tự xác thực kết nối IoT và trả về IoT Policy động (thay Cognito) |
| **JWT (HS256)** | JSON Web Token gồm 3 phần `Header.Payload.Signature` ký bằng HMAC-SHA256 để mang thông tin phiên ngắn hạn |
| **Least Privilege** | Nguyên tắc đặc quyền tối thiểu: mỗi thực thể chỉ được cấp đúng quyền cần thiết (cấm trình duyệt publish `/telemetry`) |
| **`principalId`** | Định danh chủ thể trả về từ Custom Authorizer, AWS IoT Core bắt buộc chỉ chứa ký tự `[a-zA-Z0-9]+` |
| **Resource-based Policy** | Chính sách gắn trực tiếp vào tài nguyên (như `aws lambda add-permission`) cho phép dịch vụ AWS gọi Lambda mà không cần tạo IAM Role mới |
| **CORS Preflight (`OPTIONS`)** | Yêu cầu trình duyệt tự gửi trước `POST` khác nguồn (S3 HTTP → API Gateway HTTPS) để kiểm tra quyền truy cập chéo |
| **RTT (Round-Trip Time)** | Độ trễ khứ hồi đo từ lúc trình duyệt gửi lệnh `/command` tới khi nhận gói `ACK` từ `/status` (ms) |
| **Multi-client Fan-out** | Khả năng Broker nhân bản 1 gói tin từ thiết bị đẩy đồng thời tới nhiều trình duyệt cùng subscribe |
| **CloudWatch Metric Filter** | Bộ lọc trích xuất chuỗi log (như `AUTHZ_DENY`) thành metric số lượng để vẽ biểu đồ và đặt Alarm cảnh báo |
| **IaC (CloudFormation)** | Mô tả toàn bộ hạ tầng đám mây bằng mã YAML để dựng mới và xóa sạch đồng nhất bằng một lệnh |

---

## PHỤ LỤC B: NHẬT KÝ CÔNG VIỆC 4 TUẦN & BẢNG COMMIT HASH

- **Tổng thời gian thực hiện 4 tuần (Phạm Thế Việt — 24110147)**: **37.0 giờ** *(Tuần 1: 9.0h · Tuần 2: 9.5h · Tuần 3: 9.0h · Tuần 4: 9.5h — chi tiết từng ngày xem [WORKLOG.md](../../WORKLOG.md))*.

### Bảng Lịch sử Toàn bộ Commit trên nhánh `main`

| Tuần | Commit Hash | Thời gian (UTC+07) | Nội dung chính |
| :-: | :---: | :---: | :--- |
| W1 | `e2682ed` | `11/12/2026 23:16` | Khởi tạo cấu trúc dự án, `.gitignore`, kiến trúc, S3 Static Website, IoT Thing & minh chứng |
| W1 | `33b9af9` | `11/12/2026 23:20` | Cập nhật `WORKLOG.md` và `Week1_Report.md` |
| W1 | `a6a6dc5` | `11/12/2026 23:24` | Hoàn thiện `Week1_Report.md`, link GitHub và `WORKLOG.md` |
| W2 | `b8d704e` | `21/12/2026 09:10` | Triển khai 4 khối lõi (`simulator.js`, 2 Lambda, API Gateway, Custom Authorizer, Dashboard S3) & `Week2_Report.md` |
| W3 | `24fefbb` | `22/12/2026 08:23` | Hạng mục 1 W3: Kiểm thử bảo mật âm tính (`SEC-01`→`SEC-04`), đo RTT 5 lần & `w3_01` |
| W3 | `1efaa22` | `22/12/2026 08:35` | Hạng mục 2 W3: CloudWatch Dashboard, Log Retention 7d, Metric Filters, Alarms & `w3_02`–`w3_04` |
| W3 | `88de11c` | `22/12/2026 08:48` | Hạng mục 3 W3: CloudFormation `infra/template.yaml` (14 tài nguyên), `deploy/cleanup-iac.ps1` & `w3_05`–`w3_07` |
| W3 | `05ed1a0` | `22/12/2026 08:50` | Hạng mục 4 W3: Hoàn thiện `Week3_Report.md` kèm bảng hash & cập nhật `WORKLOG.md` |
| W4 | `0c54f4f` | `01/01/2027 13:52` | Sửa 2 lỗi nhỏ W3 (`14` tài nguyên, hash `05ed1a0`) & thêm `scripts/e2e-test.mjs` |
| W4 | `4ae3e1a` | `01/01/2027 13:53` | Thêm ảnh kiểm thử tổng thể `w4_01` (`10/10 PASS`) và `w4_02` (2 tab Fan-out) |
| W4 | `717e105` | `01/01/2027 13:58` | Thêm ảnh chi phí `w4_03` (`Used $1 of $50`) và `w4_04` (Console Home Cost & usage) |
| W4 | `ee0ef4e` | `01/01/2027 14:38` | Thêm `scripts/cleanup-all.ps1` và bằng chứng xóa sạch `0 resources` (`w4_05`, `w4_06`) |
| W4 | *(commit cuối)* | `01/01/2027` | Che session token hết hạn trên `w4_03`, hoàn thiện `Week4_Report.md`, `Final_Report.md`, `WORKLOG.md` & `README.md` |
