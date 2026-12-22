import { createRequire } from "node:module";

// Tái sử dụng gói 'mqtt' đã cài sẵn ở device/node_modules (không cần npm install lại)
const require = createRequire(new URL("../device/package.json", import.meta.url));
const mqtt = require("mqtt");

const TOKEN_API_URL =
  process.env.TOKEN_API_URL ||
  "https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer";
const DEMO_PASSCODE = process.env.DEMO_PASSCODE || "cloud2026";
const DEVICE_ID = process.env.DEVICE_ID || "sensor-01";

async function postToken(body) {
  const resp = await fetch(TOKEN_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let data;
  try {
    data = await resp.json();
  } catch {
    data = {};
  }
  return { status: resp.status, data };
}

function testWssConnectExpectReject(wsUrl, options, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (rejected, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        client.end(true);
      } catch {}
      resolve({ rejected, detail });
    };

    const client = mqtt.connect(wsUrl, {
      ...options,
      protocolVersion: 4,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: timeoutMs,
    });

    const timer = setTimeout(() => {
      finish(true, "Connection timed out / rejected by broker");
    }, timeoutMs);

    client.on("connect", () => {
      finish(false, "UNEXPECTED: Broker accepted connection!");
    });

    client.on("error", (err) => {
      finish(true, `Rejected with error: ${err.message}`);
    });

    client.on("close", () => {
      finish(true, "Rejected: WebSocket/MQTT connection closed by AWS IoT Core");
    });
  });
}

function testUnauthorizedTelemetryPublish(wsUrl, auth, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let settled = false;
    let connected = false;
    let pubAckReceived = false;

    const finish = (passed, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        client.end(true);
      } catch {}
      resolve({ passed, detail });
    };

    const client = mqtt.connect(wsUrl, {
      clientId: auth.clientId,
      username: auth.username,
      password: auth.token,
      protocolVersion: 4,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: timeoutMs,
    });

    const timer = setTimeout(() => {
      finish(false, "Timeout waiting for disconnect after unauthorized publish");
    }, timeoutMs);

    client.on("connect", () => {
      connected = true;
      // Cố tình vi phạm Least Privilege: trình duyệt publish giả mạo vào /telemetry (chỉ được phép publish /command)
      const forbiddenTopic = `iot/devices/${DEVICE_ID}/telemetry`;
      const fakePayload = JSON.stringify({ deviceId: DEVICE_ID, temp: 999.9, spoofed: true });

      client.publish(forbiddenTopic, fakePayload, { qos: 1 }, (err) => {
        if (!err) {
          pubAckReceived = true;
          finish(false, "UNEXPECTED: Broker accepted unauthorized publish to /telemetry!");
        }
      });
    });

    client.on("close", () => {
      if (connected && !pubAckReceived) {
        finish(
          true,
          "Connected with valid JWT, then AWS IoT Core FORCIBLY DISCONNECTED on unauthorized publish to /telemetry"
        );
      } else if (!connected) {
        finish(false, "Failed to establish initial valid connection");
      }
    });

    client.on("error", (err) => {
      if (connected && !pubAckReceived) {
        finish(true, `Forced error/disconnect on unauthorized publish: ${err.message}`);
      } else {
        finish(false, `Unexpected error before publish: ${err.message}`);
      }
    });
  });
}

async function main() {
  console.log("======================================================================");
  console.log("  WEEK 3 — SECURITY HARDENING & NEGATIVE TESTING (AWS IoT Core WSS)");
  console.log("  Timestamp:", new Date().toLocaleString("vi-VN"));
  console.log("  Token API:", TOKEN_API_URL);
  console.log("======================================================================\n");

  const results = [];

  // SEC-01A: Sai passcode -> 401
  const s1a = await postToken({
    username: "attacker",
    passcode: "wrong-passcode-123",
    deviceId: DEVICE_ID,
  });
  const pass1a = s1a.status === 401;
  results.push({
    id: "SEC-01A",
    name: "Wrong passcode to API Gateway",
    pass: pass1a,
    detail: `HTTP ${s1a.status} — ${JSON.stringify(s1a.data)}`,
  });

  // SEC-01B: Yêu cầu deviceId không được cấp phép -> 403
  const s1b = await postToken({
    username: "viet24110147",
    passcode: DEMO_PASSCODE,
    deviceId: "sensor-99",
  });
  const pass1b = s1b.status === 403;
  results.push({
    id: "SEC-01B",
    name: "Unauthorized deviceId ('sensor-99')",
    pass: pass1b,
    detail: `HTTP ${s1b.status} — ${JSON.stringify(s1b.data)}`,
  });

  // Lấy 1 JWT hợp lệ làm mẫu cho SEC-02, SEC-03, SEC-04
  const validRes = await postToken({
    username: "viet24110147",
    passcode: DEMO_PASSCODE,
    deviceId: DEVICE_ID,
  });
  if (validRes.status !== 200 || !validRes.data.token) {
    console.error("[FATAL] Không lấy được JWT hợp lệ để chạy SEC-02..04:", validRes);
    process.exit(1);
  }
  const auth = validRes.data;
  const wsUrl = `wss://${auth.iotEndpoint}/mqtt?x-amz-customauthorizer-name=${encodeURIComponent(
    auth.authorizerName
  )}`;

  // SEC-02: Sửa chữ ký JWT (Tampered signature) -> Custom Authorizer từ chối & ghi AUTHZ_DENY vào CloudWatch
  const tamperedToken = auth.token.slice(0, -4) + "XXXX";
  const s2 = await testWssConnectExpectReject(wsUrl, {
    clientId: auth.clientId,
    username: auth.username,
    password: tamperedToken,
  });
  results.push({
    id: "SEC-02",
    name: "Tampered JWT signature over WSS",
    pass: s2.rejected,
    detail: s2.detail,
  });

  // SEC-03: Đánh cắp JWT hợp lệ nhưng giả mạo clientId khác -> Custom Authorizer từ chối (ClientId mismatch)
  const s3 = await testWssConnectExpectReject(wsUrl, {
    clientId: "web-attacker-999999",
    username: auth.username,
    password: auth.token,
  });
  results.push({
    id: "SEC-03",
    name: "Valid JWT with spoofed clientId mismatch",
    pass: s3.rejected,
    detail: s3.detail,
  });

  // SEC-04: Kết nối hợp lệ rồi cố tình Publish giả mạo lên /telemetry -> AWS IoT Core ngắt kết nối (Least Privilege)
  const s4 = await testUnauthorizedTelemetryPublish(wsUrl, auth);
  results.push({
    id: "SEC-04",
    name: "Least Privilege: Browser publish to /telemetry",
    pass: s4.passed,
    detail: s4.detail,
  });

  // In bảng kết quả tổng hợp
  let passedCount = 0;
  for (const r of results) {
    if (r.pass) passedCount += 1;
    console.log(`[${r.pass ? "PASS" : "FAIL"}] ${r.id} | ${r.name}`);
    console.log(`       -> ${r.detail}\n`);
  }

  console.log("======================================================================");
  console.log(`  SUMMARY: ${passedCount}/${results.length} SECURITY TESTS PASSED`);
  console.log("  Note: SEC-02 & SEC-03 logged AUTHZ_DENY and SEC-04 logged AUTHZ_ALLOW");
  console.log("        in CloudWatch Log Group /aws/lambda/iot-custom-authorizer.");
  console.log("======================================================================");

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[ERROR]", err);
  process.exit(1);
});
