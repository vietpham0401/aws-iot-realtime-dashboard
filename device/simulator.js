import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mqtt from "mqtt";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// === 1. Cấu hình thiết bị & đường dẫn chứng chỉ X.509 ===
const IOT_ENDPOINT =
  process.env.IOT_ENDPOINT || "aixav1al0eo5c-ats.iot.us-east-1.amazonaws.com";
const DEVICE_ID = process.env.DEVICE_ID || "sensor-01";
const USE_ALPN_443 = process.env.USE_ALPN_443 === "1"; // Đặt =1 nếu Wi-Fi chặn cổng 8883

const CERTS_DIR = path.join(__dirname, "certs");
const CA_PATH = path.join(CERTS_DIR, "AmazonRootCA1.pem");
const CERT_PATH = path.join(CERTS_DIR, "device.pem.crt");
const KEY_PATH = path.join(CERTS_DIR, "private.pem.key");

// Các MQTT Topic theo đúng chuẩn kiến trúc & sensor-01-policy (Least Privilege)
const TOPIC_TELEMETRY = `iot/devices/${DEVICE_ID}/telemetry`;
const TOPIC_COMMAND = `iot/devices/${DEVICE_ID}/command`;
const TOPIC_STATUS = `iot/devices/${DEVICE_ID}/status`;

// Kiểm tra file chứng chỉ X.509 trước khi kết nối
for (const filePath of [CA_PATH, CERT_PATH, KEY_PATH]) {
  if (!fs.existsSync(filePath)) {
    console.error(`[ERROR] Không tìm thấy file chứng chỉ: ${filePath}`);
    process.exit(1);
  }
}

// === 2. Trạng thái mô phỏng vật lý của thiết bị ===
const state = {
  temp: 28.5,       // Nhiệt độ (°C) — tăng khi quạt OFF, giảm dần khi quạt ON
  humidity: 62.0,   // Độ ẩm (%)
  led: "OFF",       // Trạng thái đèn LED
  fan: "OFF",       // Trạng thái quạt làm mát
  intervalSec: 2,   // Chu kỳ gửi telemetry (giây)
  seq: 0,           // Số thứ tự gói tin
};

let telemetryTimer = null;

function updatePhysics() {
  // Nếu quạt ON -> nhiệt độ tiến về ~23.0°C; nếu quạt OFF -> tiến về ~32.5°C
  const targetTemp = state.fan === "ON" ? 23.0 : 32.5;
  const delta = (targetTemp - state.temp) * 0.12;
  const noise = (Math.random() - 0.5) * 0.3;
  state.temp = Number(Math.max(18, Math.min(40, state.temp + delta + noise)).toFixed(2));

  // Độ ẩm biến thiên nhẹ ngược chiều nhiệt độ
  const targetHumid = state.fan === "ON" ? 56.0 : 66.0;
  const hDelta = (targetHumid - state.humidity) * 0.08 + (Math.random() - 0.5) * 0.6;
  state.humidity = Number(Math.max(30, Math.min(90, state.humidity + hDelta)).toFixed(1));
}

// === 3. Thiết lập kết nối MQTT over mTLS tới AWS IoT Core ===
const connectOptions = {
  host: IOT_ENDPOINT,
  port: USE_ALPN_443 ? 443 : 8883,
  protocol: "mqtts",
  clientId: DEVICE_ID, // Phải khớp đúng client/sensor-01 trong sensor-01-policy!
  ca: fs.readFileSync(CA_PATH),
  cert: fs.readFileSync(CERT_PATH),
  key: fs.readFileSync(KEY_PATH),
  rejectUnauthorized: true,
  keepalive: 60,
  reconnectPeriod: 3000,
  ...(USE_ALPN_443 ? { ALPNProtocols: ["x-amzn-mqtt-ca"] } : {}),
};

console.log(
  `[INIT] Đang kết nối thiết bị '${DEVICE_ID}' tới ${IOT_ENDPOINT}:${connectOptions.port} (mTLS X.509)...`
);

const client = mqtt.connect(connectOptions);

function publishTelemetry() {
  updatePhysics();
  state.seq += 1;

  const payload = {
    deviceId: DEVICE_ID,
    seq: state.seq,
    temp: state.temp,
    humidity: state.humidity,
    led: state.led,
    fan: state.fan,
    intervalSec: state.intervalSec,
    sentAt: Date.now(), // Epoch ms — dùng để đo độ trễ end-to-end
  };

  client.publish(TOPIC_TELEMETRY, JSON.stringify(payload), { qos: 0 }, (err) => {
    if (err) {
      console.error("[PUB ERROR]", err.message);
      return;
    }
    const timeStr = new Date().toLocaleTimeString("vi-VN");
    console.log(
      `[${timeStr}] PUB ${TOPIC_TELEMETRY} | #${payload.seq} | Temp=${payload.temp}°C | Humid=${payload.humidity}% | LED=${payload.led} | FAN=${payload.fan} | Every=${payload.intervalSec}s`
    );
  });
}

function startTelemetryLoop() {
  if (telemetryTimer) clearInterval(telemetryTimer);
  telemetryTimer = setInterval(publishTelemetry, state.intervalSec * 1000);
}

// === 4. Sự kiện kết nối & Lắng nghe lệnh điều khiển ngược ===
client.on("connect", () => {
  console.log(`[CONNECTED] Đã kết nối AWS IoT Core thành công với ClientID '${DEVICE_ID}'!`);

  client.subscribe(TOPIC_COMMAND, { qos: 1 }, (err) => {
    if (err) {
      console.error(`[SUB ERROR] Không thể subscribe ${TOPIC_COMMAND}:`, err.message);
      return;
    }
    console.log(`[SUBSCRIBED] Đang lắng nghe lệnh điều khiển tại: ${TOPIC_COMMAND}`);
    publishTelemetry(); // Gửi gói đầu tiên ngay lập tức
    startTelemetryLoop();
  });
});

client.on("message", (topic, messageBuffer) => {
  if (topic !== TOPIC_COMMAND) return;

  const raw = messageBuffer.toString("utf-8");
  const timeStr = new Date().toLocaleTimeString("vi-VN");
  console.log(`\n[${timeStr}] <<< NHẬN LỆNH TỪ ${topic}: ${raw}`);

  let cmd;
  try {
    cmd = JSON.parse(raw);
  } catch {
    console.error("[CMD ERROR] Payload không phải JSON hợp lệ!");
    return;
  }

  let status = "ACK";
  let detail = "Applied";

  switch (cmd.action) {
    case "SET_LED": {
      const val = String(cmd.value || "").toUpperCase();
      if (val === "ON" || val === "OFF") {
        state.led = val;
        detail = `LED set to ${val}`;
      } else {
        status = "ERROR";
        detail = "Invalid LED value (expected ON/OFF)";
      }
      break;
    }
    case "SET_FAN": {
      const val = String(cmd.value || "").toUpperCase();
      if (val === "ON" || val === "OFF") {
        state.fan = val;
        detail = `FAN set to ${val}`;
      } else {
        status = "ERROR";
        detail = "Invalid FAN value (expected ON/OFF)";
      }
      break;
    }
    case "SET_INTERVAL": {
      const sec = Number(cmd.value);
      if ([1, 2, 5, 10].includes(sec)) {
        state.intervalSec = sec;
        startTelemetryLoop();
        detail = `Sampling interval set to ${sec}s`;
      } else {
        status = "ERROR";
        detail = "Invalid interval (allowed: 1, 2, 5, 10)";
      }
      break;
    }
    default:
      status = "ERROR";
      detail = `Unknown action: ${cmd.action}`;
  }

  // Gửi phản hồi xác nhận (ACK) lên topic /status kèm timestamp để đo RTT
  const ackPayload = {
    deviceId: DEVICE_ID,
    cmdId: cmd.cmdId || `cmd-${Date.now()}`,
    action: cmd.action,
    status,
    detail,
    applied: {
      led: state.led,
      fan: state.fan,
      intervalSec: state.intervalSec,
    },
    sentAt: cmd.sentAt || null,
    ackAt: Date.now(),
  };

  client.publish(TOPIC_STATUS, JSON.stringify(ackPayload), { qos: 1 }, (err) => {
    if (err) {
      console.error("[ACK ERROR]", err.message);
      return;
    }
    console.log(`[${timeStr}] >>> ĐÃ GỬI ${status} LÊN ${TOPIC_STATUS}: ${detail}\n`);
  });

  // Gửi ngay 1 gói telemetry cập nhật trạng thái mới lên dashboard
  if (status === "ACK") {
    publishTelemetry();
  }
});

client.on("reconnect", () => console.log("[RECONNECT] Đang kết nối lại AWS IoT Core..."));
client.on("error", (err) => console.error("[MQTT ERROR]", err.message));
client.on("close", () => console.log("[CLOSED] Kết nối MQTT đã đóng."));

process.on("SIGINT", () => {
  console.log("\n[STOP] Đang tắt thiết bị giả lập...");
  if (telemetryTimer) clearInterval(telemetryTimer);
  client.end(true, () => process.exit(0));
});
