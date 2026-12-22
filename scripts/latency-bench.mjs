import { createRequire } from "node:module";

const require = createRequire(new URL("../device/package.json", import.meta.url));
const mqtt = require("mqtt");

const TOKEN_API_URL =
  process.env.TOKEN_API_URL ||
  "https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer";
const DEMO_PASSCODE = process.env.DEMO_PASSCODE || "cloud2026";
const DEVICE_ID = process.env.DEVICE_ID || "sensor-01";
const RUNS = Number(process.env.RUNS || 5);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log("======================================================================");
  console.log(`  END-TO-END REVERSE CONTROL RTT BENCHMARK (${RUNS} runs)`);
  console.log("  Timestamp:", new Date().toLocaleString("vi-VN"));
  console.log("  Yeu cau: device/simulator.js phai dang chay o 1 cua so PowerShell khac!");
  console.log("======================================================================\n");

  const resp = await fetch(TOKEN_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      username: "bench24110147",
      passcode: DEMO_PASSCODE,
      deviceId: DEVICE_ID,
    }),
  });
  const auth = await resp.json();
  if (resp.status !== 200 || !auth.token) {
    throw new Error(`Auth failed: ${resp.status} ${JSON.stringify(auth)}`);
  }

  const wsUrl = `wss://${auth.iotEndpoint}/mqtt?x-amz-customauthorizer-name=${encodeURIComponent(
    auth.authorizerName
  )}`;

  const client = mqtt.connect(wsUrl, {
    clientId: auth.clientId,
    username: auth.username,
    password: auth.token,
    protocolVersion: 4,
    clean: true,
    reconnectPeriod: 0,
  });

  const topicCmd = `iot/devices/${DEVICE_ID}/command`;
  const topicStatus = `iot/devices/${DEVICE_ID}/status`;

  await new Promise((resolve, reject) => {
    client.once("connect", resolve);
    client.once("error", reject);
  });

  await new Promise((resolve, reject) => {
    client.subscribe(topicStatus, { qos: 1 }, (err) => (err ? reject(err) : resolve()));
  });

  const rtts = [];

  for (let i = 1; i <= RUNS; i += 1) {
    const cmdId = `bench-${i}-${Date.now().toString().slice(-4)}`;
    const value = i % 2 === 1 ? "ON" : "OFF";
    const sentAt = Date.now();

    const rttMs = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        client.off("message", onMsg);
        reject(new Error(`Timeout waiting ACK for ${cmdId} (hay kiem tra simulator.js co dang chay khong!)`));
      }, 8000);

      const onMsg = (topic, buf) => {
        if (topic !== topicStatus) return;
        try {
          const msg = JSON.parse(buf.toString("utf-8"));
          if (msg.cmdId === cmdId) {
            clearTimeout(timer);
            client.off("message", onMsg);
            resolve(Date.now() - sentAt);
          }
        } catch {}
      };

      client.on("message", onMsg);
      client.publish(
        topicCmd,
        JSON.stringify({ cmdId, action: "SET_LED", value, sentAt }),
        { qos: 1 }
      );
    });

    rtts.push(rttMs);
    console.log(`  Run #${i}: SET_LED=${value.padEnd(3)} | cmdId=${cmdId} | RTT = ${rttMs} ms`);
    if (i < RUNS) await sleep(600);
  }

  const min = Math.min(...rtts);
  const max = Math.max(...rtts);
  const avg = (rtts.reduce((a, b) => a + b, 0) / rtts.length).toFixed(1);

  console.log("\n----------------------------------------------------------------------");
  console.log(`  KET QUA DO RTT (${RUNS} lan): Min = ${min} ms | Avg = ${avg} ms | Max = ${max} ms`);
  console.log("----------------------------------------------------------------------");

  client.end(true, () => process.exit(0));
}

main().catch((err) => {
  console.error("[BENCH ERROR]", err.message);
  process.exit(1);
});
