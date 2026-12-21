// === Cấu hình API Gateway (Token Issuer — Khối 2) ===
// Lưu ý: Không lưu bất kỳ JWT_SECRET hay mật khẩu nào ở phía Frontend!
const TOKEN_API_URL =
  "https://lrkjli3nl3.execute-api.us-east-1.amazonaws.com/default/iot-token-issuer";

const MAX_POINTS = 30;

// === DOM Elements ===
const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const connectForm = document.getElementById("connectForm");
const usernameInput = document.getElementById("usernameInput");
const passcodeInput = document.getElementById("passcodeInput");
const deviceIdInput = document.getElementById("deviceIdInput");
const connectBtn = document.getElementById("connectBtn");
const disconnectBtn = document.getElementById("disconnectBtn");

const metaClientId = document.getElementById("metaClientId");
const metaAuthorizer = document.getElementById("metaAuthorizer");
const metaExpiry = document.getElementById("metaExpiry");
const metaCount = document.getElementById("metaCount");

const kpiTemp = document.getElementById("kpiTemp");
const kpiTempSub = document.getElementById("kpiTempSub");
const kpiHumid = document.getElementById("kpiHumid");
const kpiActuator = document.getElementById("kpiActuator");
const kpiIntervalSub = document.getElementById("kpiIntervalSub");
const kpiRtt = document.getElementById("kpiRtt");
const kpiLastUpdate = document.getElementById("kpiLastUpdate");

const fanBadge = document.getElementById("fanBadge");
const ledBadge = document.getElementById("ledBadge");
const intervalBadge = document.getElementById("intervalBadge");
const ackBox = document.getElementById("ackBox");
const logBox = document.getElementById("logBox");

const controlButtons = [
  document.getElementById("btnFanOn"),
  document.getElementById("btnFanOff"),
  document.getElementById("btnLedOn"),
  document.getElementById("btnLedOff"),
  document.getElementById("btnInt1"),
  document.getElementById("btnInt2"),
  document.getElementById("btnInt5"),
];

// === State ===
let mqttClient = null;
let currentDeviceId = "sensor-01";
let msgCount = 0;
let pendingCommands = new Map(); // cmdId -> sentAtMs (để đo RTT khứ hồi)

// === Clock ===
function updateClock() {
  document.getElementById("clockDisplay").textContent = new Date().toLocaleString("vi-VN");
}
updateClock();
setInterval(updateClock, 1000);

// === Logger ===
function addLog(message, type = "") {
  const line = document.createElement("div");
  line.className = `log-line ${type}`;
  const ts = new Date().toLocaleTimeString("vi-VN");
  line.textContent = `[${ts}] ${message}`;
  logBox.appendChild(line);
  logBox.scrollTop = logBox.scrollHeight;
  while (logBox.children.length > 120) {
    logBox.removeChild(logBox.firstChild);
  }
}

function setStatus(mode, text) {
  statusPill.className = `status-pill ${mode}`;
  statusText.textContent = text;
}

function setControlsEnabled(enabled) {
  for (const btn of controlButtons) {
    btn.disabled = !enabled;
  }
  disconnectBtn.disabled = !enabled;
  connectBtn.disabled = enabled;
}

// === Chart.js Real-time Line Chart ===
const ctx = document.getElementById("sensorChart").getContext("2d");
const sensorChart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [
      {
        label: "Nhiệt độ (°C)",
        data: [],
        borderColor: "#38bdf8",
        backgroundColor: "rgba(56, 189, 248, 0.14)",
        borderWidth: 2,
        tension: 0.3,
        fill: true,
        yAxisID: "yTemp",
      },
      {
        label: "Độ ẩm (%)",
        data: [],
        borderColor: "#a78bfa",
        backgroundColor: "rgba(167, 139, 250, 0.08)",
        borderWidth: 2,
        tension: 0.3,
        fill: false,
        yAxisID: "yHumid",
      },
    ],
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { labels: { color: "#e2e8f0" } },
    },
    scales: {
      x: {
        ticks: { color: "#94a3b8", maxTicksLimit: 8 },
        grid: { color: "rgba(148, 163, 184, 0.1)" },
      },
      yTemp: {
        type: "linear",
        position: "left",
        suggestedMin: 20,
        suggestedMax: 36,
        ticks: { color: "#38bdf8" },
        grid: { color: "rgba(148, 163, 184, 0.1)" },
        title: { display: true, text: "°C", color: "#38bdf8" },
      },
      yHumid: {
        type: "linear",
        position: "right",
        suggestedMin: 40,
        suggestedMax: 80,
        ticks: { color: "#a78bfa" },
        grid: { drawOnChartArea: false },
        title: { display: true, text: "%", color: "#a78bfa" },
      },
    },
  },
});

function pushChartPoint(label, temp, humid) {
  sensorChart.data.labels.push(label);
  sensorChart.data.datasets[0].data.push(temp);
  sensorChart.data.datasets[1].data.push(humid);

  if (sensorChart.data.labels.length > MAX_POINTS) {
    sensorChart.data.labels.shift();
    sensorChart.data.datasets[0].data.shift();
    sensorChart.data.datasets[1].data.shift();
  }
  sensorChart.update();
}

function updateActuatorUI(led, fan, intervalSec) {
  kpiActuator.textContent = `LED: ${led} | FAN: ${fan}`;
  kpiIntervalSub.textContent = `Chu kỳ gửi: ${intervalSec}s`;

  fanBadge.textContent = fan;
  fanBadge.className = `state-tag ${fan === "ON" ? "on" : ""}`;

  ledBadge.textContent = led;
  ledBadge.className = `state-tag ${led === "ON" ? "on" : ""}`;

  intervalBadge.textContent = `${intervalSec}s`;
}

// === Kết nối 2 bước: API Gateway (lấy JWT) -> AWS IoT Core (MQTT over WSS) ===
async function connectDashboard(event) {
  event.preventDefault();

  const username = usernameInput.value.trim();
  const passcode = passcodeInput.value;
  currentDeviceId = deviceIdInput.value.trim() || "sensor-01";

  setStatus("connecting", "Đang xin JWT từ API Gateway...");
  connectBtn.disabled = true;
  addLog(`AUTH -> POST ${TOKEN_API_URL} (user=${username}, device=${currentDeviceId})`, "tx");

  let auth;
  try {
    const resp = await fetch(TOKEN_API_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, passcode, deviceId: currentDeviceId }),
    });

    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }
    auth = data;
  } catch (err) {
    setStatus("error", `Xác thực thất bại: ${err.message}`);
    addLog(`AUTH ERROR -> ${err.message}`, "err");
    connectBtn.disabled = false;
    return;
  }

  addLog(`AUTH OK -> Nhận JWT ngắn hạn (${auth.expiresIn}s), clientId=${auth.clientId}`, "ack");
  metaClientId.textContent = auth.clientId;
  metaAuthorizer.textContent = auth.authorizerName;
  metaExpiry.textContent = new Date(Date.now() + auth.expiresIn * 1000).toLocaleTimeString("vi-VN");

  // Bước 2: Mở kết nối MQTT over WebSocket (WSS cổng 443) với Custom Authorizer
  // Truyền tên authorizer qua Query String và JWT qua trường MQTT password!
  const wsUrl = `wss://${auth.iotEndpoint}/mqtt?x-amz-customauthorizer-name=${encodeURIComponent(
    auth.authorizerName
  )}`;

  setStatus("connecting", "Đang kết nối AWS IoT Core (WSS)...");
  addLog(`WSS CONNECT -> ${wsUrl}`, "tx");

  mqttClient = mqtt.connect(wsUrl, {
    clientId: auth.clientId,
    username: auth.username,
    password: auth.token,
    protocolVersion: 4, // MQTT 3.1.1 — ổn định nhất với AWS IoT Core Custom Authorizer
    clean: true,
    keepalive: 60,
    reconnectPeriod: 0,
  });

  const topicTelemetry = `iot/devices/${currentDeviceId}/telemetry`;
  const topicStatus = `iot/devices/${currentDeviceId}/status`;

  mqttClient.on("connect", () => {
    setStatus("connected", "Đã kết nối AWS IoT Core (WSS)");
    setControlsEnabled(true);
    addLog(`CONNECTED -> Custom Authorizer đã xác thực & cấp IoT Policy thành công!`, "ack");

    mqttClient.subscribe([topicTelemetry, topicStatus], { qos: 0 }, (err) => {
      if (err) {
        addLog(`SUB ERROR -> ${err.message}`, "err");
        return;
      }
      addLog(`SUBSCRIBED -> ${topicTelemetry} & ${topicStatus}`, "ack");
    });
  });

  mqttClient.on("message", (topic, payloadBuf) => {
    const raw = payloadBuf.toString("utf-8");
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      addLog(`RX ${topic} (non-JSON): ${raw}`, "rx");
      return;
    }

    if (topic === topicTelemetry) {
      msgCount += 1;
      metaCount.textContent = String(msgCount);

      const timeLabel = new Date().toLocaleTimeString("vi-VN");
      kpiTemp.textContent = `${Number(data.temp).toFixed(2)} °C`;
      kpiHumid.textContent = `${Number(data.humidity).toFixed(1)} %`;
      kpiTempSub.textContent = `Mẫu #${data.seq ?? msgCount} · Nhận lúc ${timeLabel}`;

      updateActuatorUI(data.led || "OFF", data.fan || "OFF", data.intervalSec || 2);
      pushChartPoint(timeLabel, Number(data.temp), Number(data.humidity));

      addLog(
        `RX telemetry #${data.seq ?? msgCount} | Temp=${data.temp}°C | Humid=${data.humidity}% | LED=${data.led} | FAN=${data.fan}`,
        "rx"
      );
    } else if (topic === topicStatus) {
      const receivedAt = Date.now();
      const origSentAt = pendingCommands.get(data.cmdId) || data.sentAt;
      let rttText = "—";
      if (origSentAt) {
        const rttMs = Math.max(1, receivedAt - Number(origSentAt));
        rttText = `${rttMs} ms`;
        kpiRtt.textContent = rttText;
        pendingCommands.delete(data.cmdId);
      }

      if (data.applied) {
        updateActuatorUI(data.applied.led, data.applied.fan, data.applied.intervalSec);
      }

      const nowStr = new Date().toLocaleTimeString("vi-VN");
      kpiLastUpdate.textContent = `Lệnh ${data.action} xác nhận lúc ${nowStr}`;
      ackBox.textContent = `[${nowStr}] ${data.status}: ${data.detail} (cmdId=${data.cmdId}, RTT=${rttText})`;
      addLog(`RX ACK (${data.cmdId}) -> ${data.detail} | RTT=${rttText}`, "ack");
    }
  });

  mqttClient.on("error", (err) => {
    setStatus("error", `Lỗi MQTT: ${err.message}`);
    addLog(`MQTT ERROR -> ${err.message}`, "err");
  });

  mqttClient.on("close", () => {
    if (mqttClient) {
      setStatus("", "Đã ngắt kết nối");
      setControlsEnabled(false);
      addLog("DISCONNECTED -> Phiên WebSocket đã đóng.");
      mqttClient = null;
    }
  });
}

function disconnectDashboard() {
  if (mqttClient) {
    const client = mqttClient;
    mqttClient = null;
    client.end(true);
    setStatus("", "Đã ngắt kết nối");
    setControlsEnabled(false);
    addLog("USER DISCONNECT -> Đã đóng kết nối MQTT/WSS.");
  }
}

// === Gửi lệnh điều khiển ngược (Browser -> IoT Core -> Simulated Device) ===
function sendCommand(action, value) {
  if (!mqttClient || !mqttClient.connected) {
    addLog("Không thể gửi lệnh: chưa kết nối MQTT.", "err");
    return;
  }

  const cmdId = `cmd-${Date.now().toString().slice(-6)}`;
  const sentAt = Date.now();
  pendingCommands.set(cmdId, sentAt);

  const topicCommand = `iot/devices/${currentDeviceId}/command`;
  const payload = { cmdId, action, value, sentAt };

  mqttClient.publish(topicCommand, JSON.stringify(payload), { qos: 1 }, (err) => {
    if (err) {
      addLog(`PUB CMD ERROR -> ${err.message}`, "err");
      return;
    }
    ackBox.textContent = `Đang chờ thiết bị xác nhận lệnh ${action}=${value} (${cmdId})...`;
    addLog(`TX command -> ${topicCommand} | ${JSON.stringify(payload)}`, "tx");
  });
}

// === Event Listeners ===
connectForm.addEventListener("submit", connectDashboard);
disconnectBtn.addEventListener("click", disconnectDashboard);

document.getElementById("btnFanOn").addEventListener("click", () => sendCommand("SET_FAN", "ON"));
document.getElementById("btnFanOff").addEventListener("click", () => sendCommand("SET_FAN", "OFF"));
document.getElementById("btnLedOn").addEventListener("click", () => sendCommand("SET_LED", "ON"));
document.getElementById("btnLedOff").addEventListener("click", () => sendCommand("SET_LED", "OFF"));
document.getElementById("btnInt1").addEventListener("click", () => sendCommand("SET_INTERVAL", 1));
document.getElementById("btnInt2").addEventListener("click", () => sendCommand("SET_INTERVAL", 2));
document.getElementById("btnInt5").addEventListener("click", () => sendCommand("SET_INTERVAL", 5));

document.getElementById("clearChartBtn").addEventListener("click", () => {
  sensorChart.data.labels = [];
  sensorChart.data.datasets[0].data = [];
  sensorChart.data.datasets[1].data = [];
  sensorChart.update();
  addLog("Đã xóa dữ liệu trên biểu đồ.");
});

document.getElementById("clearLogBtn").addEventListener("click", () => {
  logBox.innerHTML = "";
});

addLog("Sẵn sàng. Nhập passcode và bấm 'Kết nối MQTT/WSS' để bắt đầu.");
