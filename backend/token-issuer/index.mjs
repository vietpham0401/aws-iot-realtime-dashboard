import crypto from "node:crypto";

/**
 * AWS Lambda #1: iot-token-issuer (Node.js 20.x — 0 thư viện ngoài)
 * Nhiệm vụ: Xác thực người dùng từ Web Dashboard qua API Gateway (POST /auth/token)
 * và phát hành JWT ngắn hạn (HS256) kèm thông tin kết nối AWS IoT Core Custom Authorizer.
 */

const base64UrlEncode = (input) =>
  Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

function signJwtHS256(payload, secret) {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${signingInput}.${signature}`;
}

const ALLOWED_ORIGINS = [
  "http://iot-dashboard-24110147-us-east-1.s3-website-us-east-1.amazonaws.com",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];

function getCorsHeaders(event) {
  const reqOrigin = event?.headers?.origin || event?.headers?.Origin || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(reqOrigin)
    ? reqOrigin
    : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Max-Age": "3600",
  };
}

function jsonResponse(statusCode, body, corsHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
    body: JSON.stringify(body),
  };
}

export const handler = async (event) => {
  const corsHeaders = getCorsHeaders(event);

  // Xử lý CORS Preflight (OPTIONS) — cần thiết khi route API Gateway là ANY /iot-token-issuer
  const httpMethod = event?.requestContext?.http?.method || event?.httpMethod || "POST";
  if (httpMethod === "OPTIONS") {
    return {
      statusCode: 204,
      headers: corsHeaders,
      body: "",
    };
  }

  try {
    const JWT_SECRET = process.env.JWT_SECRET;
    const DEMO_PASSCODE = process.env.DEMO_PASSCODE || "cloud2026";
    const IOT_ENDPOINT = process.env.IOT_ENDPOINT;
    const AUTHORIZER_NAME = process.env.AUTHORIZER_NAME || "iot-dashboard-authorizer";
    const ALLOWED_DEVICES = (process.env.ALLOWED_DEVICES || "sensor-01")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const TOKEN_TTL_SECONDS = Number(process.env.TOKEN_TTL_SECONDS || 1800); // 30 phút

    if (!JWT_SECRET || !IOT_ENDPOINT) {
      console.error("Missing required environment variables: JWT_SECRET or IOT_ENDPOINT");
      return jsonResponse(500, { error: "Server misconfiguration" }, corsHeaders);
    }

    // Parse body từ API Gateway HTTP API (payload format 2.0)
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf-8")
      : event.body || "{}";

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse(400, { error: "Invalid JSON body" }, corsHeaders);
    }

    const passcode = String(body.passcode || "");
    const rawUsername = String(body.username || "viewer");
    const deviceId = String(body.deviceId || "sensor-01").trim();

    // 1. Kiểm tra passcode (so sánh hằng thời gian chống timing attack)
    const expectedBuf = Buffer.from(DEMO_PASSCODE);
    const providedBuf = Buffer.from(passcode);
    const isPasscodeValid =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!isPasscodeValid) {
      console.warn(`Failed auth attempt for user='${rawUsername}'`);
      return jsonResponse(401, { error: "Unauthorized: Invalid passcode" }, corsHeaders);
    }

    // 2. Kiểm tra quyền truy cập thiết bị (sẵn sàng mở rộng Phase 2 multi-user)
    if (!ALLOWED_DEVICES.includes(deviceId)) {
      return jsonResponse(403, { error: `Forbidden: Device '${deviceId}' is not permitted` }, corsHeaders);
    }

    // 3. Làm sạch username chỉ giữ [a-zA-Z0-9] để tương thích principalId của AWS IoT Core
    const cleanUser = rawUsername.replace(/[^a-zA-Z0-9]/g, "").slice(0, 24) || "viewer";
    const suffix = crypto.randomBytes(3).toString("hex");
    const clientId = `web-${cleanUser}-${suffix}`;

    const nowSec = Math.floor(Date.now() / 1000);
    const jwtPayload = {
      sub: cleanUser,
      clientId,
      allowedDevices: [deviceId],
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SECONDS,
    };

    const token = signJwtHS256(jwtPayload, JWT_SECRET);

    console.log(
      JSON.stringify({
        event: "TOKEN_ISSUED",
        user: cleanUser,
        clientId,
        deviceId,
        expiresIn: TOKEN_TTL_SECONDS,
      })
    );

    return jsonResponse(200, {
      token,
      iotEndpoint: IOT_ENDPOINT,
      authorizerName: AUTHORIZER_NAME,
      clientId,
      username: cleanUser,
      deviceId,
      expiresIn: TOKEN_TTL_SECONDS,
    }, corsHeaders);
  } catch (err) {
    console.error("Unhandled error in iot-token-issuer:", err);
    return jsonResponse(500, { error: "Internal server error" }, corsHeaders);
  }
};
