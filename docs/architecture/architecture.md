# Thiết kế Kiến trúc — Realtime In-Browser IoT Dashboard

## 1. Sơ đồ khối kiến trúc (Block Diagram)

```mermaid
flowchart LR
    subgraph EDGE["Edge Layer - Simulated Device"]
        DEV["Node.js IoT Simulator\n(Temp/Humid Sensor + LED/Fan Actuator)"]
    end

    subgraph CLIENT["Client Layer - User Browser"]
        WEB["Web Dashboard SPA\n(HTML/JS + MQTT.js + Chart.js)"]
    end

    subgraph AWS["AWS Cloud - Region us-east-1 (IAM: LabRole)"]
        subgraph HOSTING["Static Hosting"]
            S3["Amazon S3 Bucket\n(Static Website Hosting)"]
        end

        subgraph AUTH["Authentication Layer (No Cognito)"]
            APIGW["Amazon API Gateway\n(HTTP API + CORS)"]
            AUTH_FN["AWS Lambda Node.js 20\n(Token Issuer - HMAC JWT)"]
        end

        subgraph IOT["IoT Messaging Layer"]
            IOTCORE["AWS IoT Core\n(Message Broker + Device Policy)"]
            CUST_AUTH["IoT Custom Authorizer\n(signingDisabled=true)"]
            AUTHZ_FN["AWS Lambda Node.js 20\n(Custom Authorizer -> IoT Policy)"]
        end

        subgraph OBS["Monitoring & Governance"]
            CW["Amazon CloudWatch\n(Logs + Metrics)"]
            CFN["AWS CloudFormation\n(IaC + Tags)"]
        end
    end

    WEB -- "1. GET index.html / app.js (HTTP)" --> S3
    WEB -- "2. POST /auth/token (HTTPS)" --> APIGW
    APIGW -- "3. Invoke" --> AUTH_FN
    AUTH_FN -- "4. Return Short-Lived JWT + Endpoint" --> WEB

    WEB <-- "5. MQTT over WebSocket (WSS :443)" --> IOTCORE
    IOTCORE -- "6. Verify JWT on CONNECT" --> CUST_AUTH
    CUST_AUTH -- "7. Invoke" --> AUTHZ_FN
    AUTHZ_FN -- "8. Allow IoT Policy Document" --> IOTCORE

    DEV <-- "9. MQTT over mTLS (X.509 :8883)" --> IOTCORE

    AUTH_FN -. "Logs" .-> CW
    AUTHZ_FN -. "Logs" .-> CW
    IOTCORE -. "Logs" .-> CW
```

## 2. Sơ đồ luồng hoạt động (Sequence Diagram)

```mermaid
sequenceDiagram
    actor User as Người dùng (Browser)
    participant S3 as Amazon S3
    participant API as API Gateway + Auth Lambda
    participant IoT as AWS IoT Core
    participant Authz as Custom Authorizer Lambda
    participant Dev as Simulated Device (Node.js)

    Note over User,Dev: Luồng 1: Tải Web & Xác thực kết nối MQTT over WebSocket
    User->>S3: 1. Truy cập Web Dashboard
    S3-->>User: 2. Trả về HTML / JS / MQTT.js / Chart.js
    User->>API: 3. POST /auth/token (username, passcode, deviceId)
    API-->>User: 4. Trả về { jwtToken, iotEndpoint, authorizerName, clientId }
    User->>IoT: 5. WSS CONNECT (customauthorizer-name + password=jwtToken)
    IoT->>Authz: 6. Chuyển thông tin CONNECT sang Custom Authorizer Lambda
    Authz->>Authz: 7. Xác minh chữ ký HMAC-SHA256, hạn dùng exp, quyền deviceId
    Authz-->>IoT: 8. Trả về isAuthenticated=true, principalId, policyDocuments
    IoT-->>User: 9. CONNACK (Kết nối thành công)
    User->>IoT: 10. SUBSCRIBE iot/devices/sensor-01/telemetry & /status

    Note over User,Dev: Luồng 2: Truyền dữ liệu cảm biến thời gian thực
    loop Mỗi 2 giây
        Dev->>IoT: 11. PUBLISH iot/devices/sensor-01/telemetry
        IoT->>User: 12. Đẩy gói MQTT tức thời qua WebSocket
        User->>User: 13. Vẽ biểu đồ Chart.js & hiển thị độ trễ (ms)
    end

    Note over User,Dev: Luồng 3: Điều khiển ngược thiết bị & ACK
    User->>IoT: 14. PUBLISH iot/devices/sensor-01/command (SET_FAN: ON, cmdId)
    IoT->>Dev: 15. Chuyển lệnh tới Simulated Device
    Dev->>Dev: 16. Áp dụng trạng thái mới (Quạt=ON)
    Dev->>IoT: 17. PUBLISH iot/devices/sensor-01/status (cmdId, ACK, ackAt)
    IoT->>User: 18. Đẩy phản hồi ACK lên Browser
    User->>User: 19. Cập nhật UI & đo RTT (ackAt - sentAt)
```

## 3. Quy ước MQTT Topic & Ma trận Phân quyền (Least Privilege)

| Topic | Simulated Device (`sensor-01`, X.509 mTLS) | Browser Dashboard (Custom Authorizer WSS) |
| :--- | :---: | :---: |
| `iot/devices/sensor-01/telemetry` | **Publish** | **Subscribe / Receive** (cấm Publish) |
| `iot/devices/sensor-01/command` | **Subscribe / Receive** | **Publish** |
| `iot/devices/sensor-01/status` | **Publish** | **Subscribe / Receive** (cấm Publish) |
