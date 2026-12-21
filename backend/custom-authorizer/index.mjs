import crypto from "node:crypto";

/**
 * AWS Lambda #2: iot-custom-authorizer (Node.js 20.x — 0 thư viện ngoài)
 * Nhiệm vụ: Thay thế Amazon Cognito cho AWS IoT Core.
 * Khi trình duyệt kết nối MQTT over WebSocket (WSS :443), AWS IoT Core gọi hàm này
 * để xác minh chữ ký JWT HS256 (truyền qua MQTT password) và trả về IoT Policy động
 * theo nguyên tắc đặc quyền tối thiểu (Least Privilege).
 */

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf-8");
}

function verifyJwtHS256(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed JWT (expected 3 segments)");
  }

  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  const sigBuf = Buffer.from(encodedSig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Invalid JWT signature");
  }

  const header = JSON.parse(base64UrlDecode(encodedHeader));
  if (header.alg !== "HS256") {
    throw new Error(`Unsupported JWT algorithm: ${header.alg}`);
  }

  const payload = JSON.parse(base64UrlDecode(encodedPayload));
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || nowSec >= payload.exp) {
    throw new Error("JWT has expired");
  }

  return payload;
}

function denyResponse(reason) {
  console.warn(JSON.stringify({ event: "AUTHZ_DENY", reason }));
  return {
    isAuthenticated: false,
    principalId: "unauthorized",
    disconnectAfterInSeconds: 3600,
    refreshAfterInSeconds: 300,
    policyDocuments: [],
  };
}

function buildLeastPrivilegePolicy(region, accountId, clientId, allowedDevices) {
  const subTopicFilters = [];
  const recvTopics = [];
  const pubTopics = [];

  for (const dev of allowedDevices) {
    subTopicFilters.push(
      `arn:aws:iot:${region}:${accountId}:topicfilter/iot/devices/${dev}/telemetry`,
      `arn:aws:iot:${region}:${accountId}:topicfilter/iot/devices/${dev}/status`
    );
    recvTopics.push(
      `arn:aws:iot:${region}:${accountId}:topic/iot/devices/${dev}/telemetry`,
      `arn:aws:iot:${region}:${accountId}:topic/iot/devices/${dev}/status`
    );
    // Trình duyệt CHỈ được publish lệnh điều khiển (/command), CẤM giả mạo /telemetry hoặc /status!
    pubTopics.push(
      `arn:aws:iot:${region}:${accountId}:topic/iot/devices/${dev}/command`
    );
  }

  return {
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Action: "iot:Connect",
        Resource: `arn:aws:iot:${region}:${accountId}:client/${clientId}`,
      },
      {
        Effect: "Allow",
        Action: "iot:Subscribe",
        Resource: subTopicFilters,
      },
      {
        Effect: "Allow",
        Action: "iot:Receive",
        Resource: recvTopics,
      },
      {
        Effect: "Allow",
        Action: "iot:Publish",
        Resource: pubTopics,
      },
    ],
  };
}

export const handler = async (event) => {
  try {
    const JWT_SECRET = process.env.JWT_SECRET;
    const AWS_REGION = process.env.AWS_REGION || "us-east-1";
    const ACCOUNT_ID = process.env.AWS_ACCOUNT_ID || "851725395539";

    if (!JWT_SECRET) {
      return denyResponse("Missing JWT_SECRET environment variable");
    }

    // 1. Lấy token từ MQTT password (AWS IoT Core mã hóa Base64 trường password trước khi gửi vào Lambda)
    const mqttData = event?.protocolData?.mqtt || {};
    const rawPassword = mqttData.password || event?.token || "";
    if (!rawPassword) {
      return denyResponse("Missing JWT token in MQTT password");
    }

    const token = rawPassword.includes(".")
      ? rawPassword
      : Buffer.from(rawPassword, "base64").toString("utf-8");

    // 2. Xác minh chữ ký HMAC-SHA256 và thời hạn exp của JWT
    const claims = verifyJwtHS256(token, JWT_SECRET);

    // 3. Kiểm tra khớp clientId để chống đánh cắp token gắn sang clientId khác
    const mqttClientId = mqttData.clientId || claims.clientId;
    if (claims.clientId && mqttClientId && mqttClientId !== claims.clientId) {
      return denyResponse(`ClientId mismatch: expected '${claims.clientId}', got '${mqttClientId}'`);
    }

    const allowedDevices = Array.isArray(claims.allowedDevices) && claims.allowedDevices.length > 0
      ? claims.allowedDevices
      : ["sensor-01"];

    // 4. Tạo principalId CHỈ gồm ký tự chữ và số [a-zA-Z0-9]+ (bắt buộc của AWS IoT Core!)
    const principalId =
      `${claims.sub || "viewer"}${mqttClientId || ""}`.replace(/[^a-zA-Z0-9]/g, "").slice(0, 64) ||
      "iotviewer";

    const policyDoc = buildLeastPrivilegePolicy(
      AWS_REGION,
      ACCOUNT_ID,
      mqttClientId,
      allowedDevices
    );

    console.log(
      JSON.stringify({
        event: "AUTHZ_ALLOW",
        principalId,
        clientId: mqttClientId,
        allowedDevices,
      })
    );

    return {
      isAuthenticated: true,
      principalId,
      disconnectAfterInSeconds: 3600,
      refreshAfterInSeconds: 300,
      policyDocuments: [policyDoc],
    };
  } catch (err) {
    return denyResponse(err.message || "Token verification failed");
  }
};
