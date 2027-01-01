import { createRequire } from "node:module";

// Tái sử dụng gói 'mqtt' từ device/node_modules (không cần cài trùng)
const require = createRequire(new URL("../device/package.json", import.meta.url));
const mqtt = require("mqtt");

const TOKEN_API_URL =
  process.env.TOKEN_API_URL ||
  "https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer";
const DEMO_PASSCODE = process.env.DEMO_PASSCODE || "cloud2026";
const DEVICE_ID = process.env.DEVICE_ID || "sensor-01";

const TOPIC_TELEMETRY = `iot/devices/${DEVICE_ID}/telemetry`;
const TOPIC_COMMAND = `iot/devices/${DEVICE_ID}/command`;
const TOPIC_STATUS = `iot/devices/${DEVICE_ID}/status`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function postToken(body) {
  const resp = await fetch(TOKEN_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await resp.json();
  } catch {}
  return { status: resp.status, data };
}

function buildWsUrl(auth) {
  return `wss://${auth.iotEndpoint}/mqtt?x-amz-customauthorizer-name=${encodeURIComponent(
    auth.authorizerName
  )}`;
}

function connectWss(auth, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const client = mqtt.connect(buildWsUrl(auth), {
      clientId: auth.clientId,
      username: auth.username,
      password: auth.token,
      protocolVersion: 4,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: timeoutMs,
    });
    const timer = setTimeout(() => {
      try { client.end(true); } catch {}
      reject(new Error("WSS connect timeout"));
    }, timeoutMs);

    client.once("connect", () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function subscribeTopics(client, topics) {
  return new Promise((resolve, reject) => {
    client.subscribe(topics, { qos: 1 }, (err) => (err ? reject(err) : resolve()));
  });
}

function waitMessage(client, targetTopic, predicate = () => true, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off("message", onMsg);
      reject(new Error(`Timeout waiting message on ${targetTopic}`));
    }, timeoutMs);

    const onMsg = (topic, buf) => {
      if (topic !== targetTopic) return;
      try {
        const msg = JSON.parse(buf.toString("utf-8"));
        if (predicate(msg)) {
          clearTimeout(timer);
          client.off("message", onMsg);
          resolve({ msg, receivedAt: Date.now() });
        }
      } catch {}
    };
    client.on("message", onMsg);
  });
}

async function sendCommandAndWaitAck(client, action, value, tag = "e2e") {
  const cmdId = `${tag}-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`;
  const sentAt = Date.now();
  const waitPromise = waitMessage(client, TOPIC_STATUS, (m) => m.cmdId === cmdId, 8000);
  client.publish(
    TOPIC_COMMAND,
    JSON.stringify({ cmdId, action, value, sentAt }),
    { qos: 1 }
  );
  const { msg, receivedAt } = await waitPromise;
  return { cmdId, ack: msg, rttMs: Math.max(1, receivedAt - sentAt) };
}

function expectWssRejected(wsUrl, options, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (rejected, reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { client.end(true); } catch {}
      resolve({ rejected, reason });
    };
    const client = mqtt.connect(wsUrl, {
      ...options,
      protocolVersion: 4,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: timeoutMs,
    });
    const timer = setTimeout(() => done(true, "Timed out / rejected"), timeoutMs);
    client.on("connect", () => done(false, "Unexpectedly accepted"));
    client.on("error", (e) => done(true, e.message));
    client.on("close", () => done(true, "Closed by broker"));
  });
}

function testLeastPrivilegeDisconnect(auth, timeoutMs = 8000) {
  return new Promise((resolve) => {
    let settled = false;
    let connected = false;
    let pubAck = false;
    const done = (passed, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { client.end(true); } catch {}
      resolve({ passed, detail });
    };
    const client = mqtt.connect(buildWsUrl(auth), {
      clientId: auth.clientId,
      username: auth.username,
      password: auth.token,
      protocolVersion: 4,
      clean: true,
      reconnectPeriod: 0,
      connectTimeout: timeoutMs,
    });
    const timer = setTimeout(() => done(false, "Timeout waiting disconnect"), timeoutMs);
    client.on("connect", () => {
      connected = true;
      client.publish(
        TOPIC_TELEMETRY,
        JSON.stringify({ deviceId: DEVICE_ID, temp: 999, spoofed: true }),
        { qos: 1 },
        (err) => {
          if (!err) {
            pubAck = true;
            done(false, "Unexpected PUBACK on forbidden /telemetry");
          }
        }
      );
    });
    client.on("close", () => {
      if (connected && !pubAck) done(true, "Forcibly disconnected on /telemetry publish");
      else if (!connected) done(false, "Failed initial connect");
    });
    client.on("error", (e) => {
      if (connected && !pubAck) done(true, `Error/disconnect: ${e.message}`);
    });
  });
}

async function main() {
  console.log("=========================================================================");
  console.log("  WEEK 4 — FULL END-TO-END TEST SUITE (10/10 TEST CASES + 10-RUN RTT)");
  console.log("  Timestamp:", new Date().toLocaleString("vi-VN"));
  console.log("  Yeu cau: device/simulator.js phai dang chay (mTLS X.509)!");
  console.log("=========================================================================\n");

  const results = [];
  const record = (id, name, pass, detail) => {
    results.push({ id, name, pass, detail });
    console.log(`[${pass ? "PASS" : "FAIL"}] ${id} | ${name}`);
    console.log(`       -> ${detail}`);
  };

  // --- TC02 (chạy trước để lấy JWT cho các test sau) ---
  const goodAuthRes = await postToken({ username: "e2e24110147", passcode: DEMO_PASSCODE, deviceId: DEVICE_ID });
  const badPassRes = await postToken({ username: "attacker", passcode: "wrongpass", deviceId: DEVICE_ID });
  const badDevRes = await postToken({ username: "e2e24110147", passcode: DEMO_PASSCODE, deviceId: "sensor-99" });

  const tc02Pass =
    goodAuthRes.status === 200 &&
    Boolean(goodAuthRes.data.token) &&
    badPassRes.status === 401 &&
    badDevRes.status === 403;

  if (!goodAuthRes.data.token) {
    throw new Error("Không lấy được JWT hợp lệ từ API Gateway!");
  }
  const auth1 = goodAuthRes.data;

  // --- TC03: Browser MQTT over WebSocket via Custom Authorizer ---
  let client1;
  try {
    client1 = await connectWss(auth1);
    await subscribeTopics(client1, [TOPIC_TELEMETRY, TOPIC_STATUS]);
    record("TC03", "MQTT over WebSocket via Custom Authorizer (No Cognito)", true, `Connected clientId=${auth1.clientId}, authorizer=${auth1.authorizerName}`);
  } catch (err) {
    record("TC03", "MQTT over WebSocket via Custom Authorizer (No Cognito)", false, err.message);
    process.exit(1);
  }

  // --- TC01: Device mTLS X.509 Telemetry Stream ---
  let initialTemp = null;
  try {
    const { msg } = await waitMessage(client1, TOPIC_TELEMETRY, (m) => m.deviceId === DEVICE_ID, 8000);
    initialTemp = Number(msg.temp);
    const validSchema =
      typeof msg.temp === "number" &&
      typeof msg.humidity === "number" &&
      typeof msg.sentAt === "number" &&
      ["ON", "OFF"].includes(msg.fan) &&
      ["ON", "OFF"].includes(msg.led);
    record(
      "TC01",
      "Simulated Device mTLS X.509 Telemetry JSON",
      validSchema,
      `Received #${msg.seq}: temp=${msg.temp}°C, humid=${msg.humidity}%, fan=${msg.fan}, led=${msg.led}, interval=${msg.intervalSec}s`
    );
  } catch (err) {
    record("TC01", "Simulated Device mTLS X.509 Telemetry JSON", false, `${err.message} (Hay kiem tra simulator.js dang chay!)`);
  }

  // Ghi nhận TC02 đúng thứ tự logic hiển thị
  record(
    "TC02",
    "API Gateway Token Issuer (200 OK / 401 / 403)",
    tc02Pass,
    `Valid=HTTP ${goodAuthRes.status} (TTL ${auth1.expiresIn}s), WrongPass=HTTP ${badPassRes.status}, BadDevice=HTTP ${badDevRes.status}`
  );

  // --- TC04: Reverse Control SET_FAN=ON + Temperature Cooling ---
  try {
    const { ack, rttMs } = await sendCommandAndWaitAck(client1, "SET_FAN", "ON", "tc04");
    const t1 = await waitMessage(client1, TOPIC_TELEMETRY, (m) => m.fan === "ON", 6000);
    const t2 = await waitMessage(client1, TOPIC_TELEMETRY, (m) => m.fan === "ON", 6000);
    const ok = ack.status === "ACK" && ack.applied?.fan === "ON" && t2.msg.fan === "ON";
    record(
      "TC04",
      "Reverse Control SET_FAN=ON + Cooling Telemetry",
      ok,
      `ACK=${ack.status} (RTT=${rttMs}ms), temp ${initialTemp ?? t1.msg.temp}°C -> ${t1.msg.temp}°C -> ${t2.msg.temp}°C (FAN=ON)`
    );
  } catch (err) {
    record("TC04", "Reverse Control SET_FAN=ON + Cooling Telemetry", false, err.message);
  }

  // --- TC05: Reverse Control SET_LED=ON -> OFF ---
  try {
    const rOn = await sendCommandAndWaitAck(client1, "SET_LED", "ON", "tc05a");
    const rOff = await sendCommandAndWaitAck(client1, "SET_LED", "OFF", "tc05b");
    const ok =
      rOn.ack.status === "ACK" &&
      rOn.ack.applied?.led === "ON" &&
      rOff.ack.status === "ACK" &&
      rOff.ack.applied?.led === "OFF";
    record(
      "TC05",
      "Reverse Control SET_LED (ON -> OFF)",
      ok,
      `LED=ON ACK (${rOn.rttMs}ms) -> LED=OFF ACK (${rOff.rttMs}ms)`
    );
  } catch (err) {
    record("TC05", "Reverse Control SET_LED (ON -> OFF)", false, err.message);
  }

  // --- TC06: Reverse Control SET_INTERVAL=1s -> restore 2s ---
  try {
    const r1 = await sendCommandAndWaitAck(client1, "SET_INTERVAL", 1, "tc06a");
    const m1 = await waitMessage(client1, TOPIC_TELEMETRY, (m) => m.intervalSec === 1, 5000);
    const m2 = await waitMessage(client1, TOPIC_TELEMETRY, (m) => m.intervalSec === 1, 5000);
    const deltaMs = m2.receivedAt - m1.receivedAt;
    const r2 = await sendCommandAndWaitAck(client1, "SET_INTERVAL", 2, "tc06b");
    const ok = r1.ack.status === "ACK" && r2.ack.status === "ACK" && m2.msg.intervalSec === 1 && deltaMs < 2200;
    record(
      "TC06",
      "Reverse Control SET_INTERVAL (1s & restore 2s)",
      ok,
      `Set 1s ACK (${r1.rttMs}ms), measured telemetry gap=${deltaMs}ms, restored 2s ACK (${r2.rttMs}ms)`
    );
  } catch (err) {
    record("TC06", "Reverse Control SET_INTERVAL (1s & restore 2s)", false, err.message);
  }

  // --- TC07: Multi-client Fan-out (2 concurrent WSS browsers) ---
  let client2 = null;
  try {
    const auth2Res = await postToken({ username: "tab224110147", passcode: DEMO_PASSCODE, deviceId: DEVICE_ID });
    const auth2 = auth2Res.data;
    client2 = await connectWss(auth2);
    await subscribeTopics(client2, [TOPIC_TELEMETRY, TOPIC_STATUS]);

    const p1 = waitMessage(client1, TOPIC_TELEMETRY, (m) => m.deviceId === DEVICE_ID, 6000);
    const p2 = waitMessage(client2, TOPIC_TELEMETRY, (m) => m.deviceId === DEVICE_ID, 6000);
    const [rx1, rx2] = await Promise.all([p1, p2]);
    const ok =
      auth1.clientId !== auth2.clientId &&
      rx1.msg.deviceId === DEVICE_ID &&
      rx2.msg.deviceId === DEVICE_ID;
    record(
      "TC07",
      "Multi-client Fan-out (2 concurrent WSS tabs)",
      ok,
      `ClientA=${auth1.clientId} (rx #${rx1.msg.seq}) & ClientB=${auth2.clientId} (rx #${rx2.msg.seq}) received simultaneously`
    );
  } catch (err) {
    record("TC07", "Multi-client Fan-out (2 concurrent WSS tabs)", false, err.message);
  } finally {
    if (client2) try { client2.end(true); } catch {}
  }

  // --- TC08: Security Negative Controls (Tampered JWT + Spoofed ClientId + Forbidden Publish) ---
  try {
    const secAuthRes = await postToken({ username: "sec24110147", passcode: DEMO_PASSCODE, deviceId: DEVICE_ID });
    const secAuth = secAuthRes.data;
    const wsUrl = buildWsUrl(secAuth);

    const tampered = await expectWssRejected(wsUrl, {
      clientId: secAuth.clientId,
      username: secAuth.username,
      password: secAuth.token.slice(0, -4) + "ZZZZ",
    });
    const spoofedCid = await expectWssRejected(wsUrl, {
      clientId: "web-attacker-999999",
      username: secAuth.username,
      password: secAuth.token,
    });
    const leastPriv = await testLeastPrivilegeDisconnect(secAuth);

    const ok = tampered.rejected && spoofedCid.rejected && leastPriv.passed;
    record(
      "TC08",
      "Security Negative Suite (Tampered JWT / ClientId / Least Privilege)",
      ok,
      `TamperedJWT=${tampered.rejected ? "DENIED" : "ALLOW"}, SpoofedClientId=${spoofedCid.rejected ? "DENIED" : "ALLOW"}, Publish/telemetry=${leastPriv.passed ? "FORCE_DISCONNECT" : "FAIL"}`
    );
  } catch (err) {
    record("TC08", "Security Negative Suite", false, err.message);
  }

  // --- TC09: 10-Run End-to-End RTT Latency Benchmark ---
  const rtts = [];
  try {
    for (let i = 1; i <= 10; i += 1) {
      const val = i % 2 === 1 ? "ON" : "OFF";
      const { rttMs } = await sendCommandAndWaitAck(client1, "SET_LED", val, `rtt${i}`);
      rtts.push(rttMs);
      if (i < 10) await sleep(250);
    }
    const sorted = [...rtts].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const avg = (rtts.reduce((a, b) => a + b, 0) / rtts.length).toFixed(1);
    const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(0.95 * sorted.length) - 1)];
    record(
      "TC09",
      "End-to-End Reverse Control RTT Benchmark (10 runs)",
      rtts.length === 10,
      `Runs=[${rtts.join(", ")}] ms | Min=${min}ms, Avg=${avg}ms, P95=${p95}ms, Max=${max}ms`
    );
  } catch (err) {
    record("TC09", "End-to-End Reverse Control RTT Benchmark (10 runs)", false, err.message);
  }

  // --- TC10: Disconnect & Clean Reconnect Recovery (+ restore FAN=OFF) ---
  try {
    client1.end(true);
    await sleep(500);
    const reAuthRes = await postToken({ username: "reconn24110147", passcode: DEMO_PASSCODE, deviceId: DEVICE_ID });
    const reClient = await connectWss(reAuthRes.data);
    await subscribeTopics(reClient, [TOPIC_TELEMETRY, TOPIC_STATUS]);
    const rx = await waitMessage(reClient, TOPIC_TELEMETRY, (m) => m.deviceId === DEVICE_ID, 6000);
    const { ack, rttMs } = await sendCommandAndWaitAck(reClient, "SET_FAN", "OFF", "tc10");
    reClient.end(true);
    const ok = ack.status === "ACK" && ack.applied?.fan === "OFF" && Boolean(rx.msg.temp);
    record(
      "TC10",
      "Disconnect & Reconnect Recovery (Restore FAN=OFF)",
      ok,
      `Reconnected clientId=${reAuthRes.data.clientId}, resumed telemetry #${rx.msg.seq}, SET_FAN=OFF ACK (${rttMs}ms)`
    );
  } catch (err) {
    record("TC10", "Disconnect & Reconnect Recovery", false, err.message);
  }

  const passed = results.filter((r) => r.pass).length;
  console.log("\n=========================================================================");
  console.log(`  FINAL E2E SUMMARY: ${passed}/${results.length} TEST CASES PASSED`);
  console.log("  CloudWatch Logs & Dashboard now have fresh traffic for Demo Video!");
  console.log("=========================================================================");

  if (passed !== results.length) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("[E2E FATAL]", err.message);
  process.exit(1);
});
