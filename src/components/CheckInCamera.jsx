import { useState, useRef, useEffect, useCallback } from "react";
import * as faceapi from "face-api.js";

// ─── Config ──────────────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_BASE ?? "";
const DEVICE_ID = `CAM-WEB-${navigator.userAgent.slice(0, 8).replace(/\s/g, "")}`;
const MODEL_URL = "/models"; // face-api.js models ở public/models/
const SCAN_INTERVAL_MS = 1800;  // quét mỗi 1.8s
const CONFIDENCE_DISPLAY = 0.72;  // ngưỡng hiển thị "đang nhận diện"

// ─── Kiểu dữ liệu trạng thái ─────────────────────────────────────────────────
const STATUS = {
  IDLE: "idle",
  LOADING: "loading",
  READY: "ready",
  SCANNING: "scanning",
  SUCCESS: "success",
  DUPLICATE: "duplicate",
  DENIED: "denied",
  ERROR: "error",
};

const CSS = `
  /* Ép từ html, body cho đến thẻ root ngoài cùng không được có khoảng cách và phải tối màu */
  html, body, #root {
    margin: 0 !important;
    padding: 0 !important;
    background-color: #030712 !important;
    min-height: 100vh !important;
  }

  *, *:before, *:after {
    box-sizing: border-box !important;
  }

  /* Giữ nguyên các keyframes animation của bồ ở dưới... */
  @keyframes scanDown {
    0% { top: 0; opacity: 0; }
    10% { opacity: 1; }
    90% { opacity: 1; }
    100% { top: 100%; opacity: 0; }
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.2); opacity: 0.4; }
  }
`;

export default function CheckInCamera({ eventId = 3, eventTitle = "FPT Summer Tech Talk 2026", onBack }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  console.log(">>> BẮT QUẢ TANG EVENT ID:", eventId, "Kiểu dữ liệu:", typeof eventId);
  const intervalRef = useRef(null);
  const streamRef = useRef(null);

  const [status, setStatus] = useState(STATUS.LOADING);
  const [message, setMessage] = useState("Đang tải model AI...");
  const [lastResult, setLastResult] = useState(null);    // { name, studentCode, time, confidence }
  const [scanCount, setScanCount] = useState(0);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);

  // 🎯 TUYỆT CHIÊU: Dùng Ref để lưu trữ hàm quét mới nhất, bẻ gãy bẫy Stale Closure của setInterval
  const detectAndSendRef = useRef(null);

  // Luôn cập nhật ref trỏ về hàm quét mang trạng thái mới nhất (state mới nhất)
  useEffect(() => {
    detectAndSendRef.current = detectAndSend;
  }, [status, modelsLoaded, faceDetected]);

  // ── Load face-api.js models ─────────────────────────────────────────────────
  useEffect(() => {
    const loadModels = async () => {
      try {
        setMessage("Đang tải model AI nhận diện khuôn mặt...");
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setModelsLoaded(true);
        setMessage("Model AI đã sẵn sàng. Đang khởi động camera...");
        await startCamera();
      } catch (err) {
        setStatus(STATUS.ERROR);
        setMessage(`Lỗi tải model AI: ${err.message}`);
      }
    };
    loadModels();

    return () => {
      stopCamera();
      clearInterval(intervalRef.current);
    };
  }, []);

  // ── Khởi động camera ────────────────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
          frameRate: { ideal: 30 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setStatus(STATUS.READY);
          setMessage("Camera sẵn sàng. Nhìn thẳng vào camera để check-in.");
          startScanLoop();
        };
      }
    } catch (err) {
      setStatus(STATUS.ERROR);
      setMessage("Không thể truy cập camera. Vui lòng cấp quyền và tải lại trang.");
    }
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    clearInterval(intervalRef.current);
  };

  // ── Vòng lặp quét khuôn mặt ─────────────────────────────────────────────────
  const startScanLoop = useCallback(() => {
    clearInterval(intervalRef.current); // Xóa interval cũ để phòng hờ lặp kép
    intervalRef.current = setInterval(async () => {
      // Gọi thông qua Ref để luôn thực thi phiên bản hàm có State mới nhất!
      if (detectAndSendRef.current) {
        await detectAndSendRef.current();
      }
    }, SCAN_INTERVAL_MS);
  }, []);

  const detectAndSend = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !modelsLoaded) return;
    if (video.paused || video.ended || video.readyState < 2) return;

    try {
      // 🔥 TỐI ƯU KHỦNG: Quét trực tiếp trên thẻ <video> thay vì ép qua canvas 2D vẽ lại.
      // Sẽ không bao giờ bị dính lỗi cảnh báo "willReadFrequently" của Chrome nữa bồ nhé!
      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.5 }))
        .withFaceLandmarks(true)
        .withFaceDescriptor();

      if (!detection) {
        setFaceDetected(false);
        setMessage("Không phát hiện khuôn mặt. Vui lòng nhìn thẳng vào camera.");
        return;
      }

      setFaceDetected(true);
      const confidence = detection.detection.score;

      if (confidence < CONFIDENCE_DISPLAY) {
        setMessage("Đang điều chỉnh góc chụp...");
        return;
      }

      // Đang bận gửi API hoặc đã thành công thì không quét đè lệnh lên nhau
      if (status === STATUS.SCANNING || status === STATUS.SUCCESS) return;

      // Đã có khuôn mặt đủ rõ → gửi lên API
      setStatus(STATUS.SCANNING);
      setMessage("Đang xác minh danh tính...");
      setScanCount((c) => c + 1);

      const faceVector = Array.from(detection.descriptor); // float[128]
      await callCheckinAPI(faceVector);

    } catch (err) {
      console.warn("[FaceScan] Frame error:", err);
    }
  }, [modelsLoaded, status]);

  // ── Gọi API .NET ─────────────────────────────────────────────────────────────
  const callCheckinAPI = async (faceVector) => {
    // Tạm dừng scan để tránh gọi API dồn dập
    clearInterval(intervalRef.current);

    try {
      const token = localStorage.getItem("access_token") ?? "";

      const res = await fetch(`${API_BASE}/api/v1/checkin/face-scan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          faceVector,                      // float[128] — khớp với FaceScanRequest
          deviceId: DEVICE_ID,
          eventId: Number(eventId),
        }),
      });

      const data = await res.json();
      handleAPIResponse(data);

    } catch (err) {
      setStatus(STATUS.ERROR);
      setMessage("Lỗi kết nối server. Kiểm tra mạng và thử lại.");
      scheduleResume(3000);
    }
  };

  const handleAPIResponse = (data) => {
    if (!data.success) {
      // Phân loại lỗi từ server
      const msg = data.data?.message ?? data.message ?? "";

      if (msg.includes("ALREADY_CHECKED_IN")) {
        setStatus(STATUS.DUPLICATE);
        setMessage("Bạn đã check-in trước đó rồi!");
        setLastResult({ ...data.data, time: new Date() });
        scheduleResume(4000);
        return;
      }
      if (msg.includes("CHECK_IN_SESSION_CLOSED")) {
        setStatus(STATUS.DENIED);
        setMessage("Cổng check-in chưa mở hoặc đã đóng.");
        scheduleResume(5000);
        return;
      }
      if (msg.includes("NOT_REGISTERED")) {
        setStatus(STATUS.DENIED);
        setMessage("Khuôn mặt không có trong danh sách đăng ký.");
        scheduleResume(3000);
        return;
      }
      if (msg.includes("LOW_CONFIDENCE")) {
        setStatus(STATUS.READY);
        setMessage("Vui lòng nhìn thẳng và gần camera hơn.");
        scheduleResume(1500);
        return;
      }

      // Lỗi khác
      setStatus(STATUS.ERROR);
      setMessage(data.message ?? "Xác minh thất bại.");
      scheduleResume(3000);
      return;
    }

    // Thành công ✅
    const result = data.data;
    setStatus(STATUS.SUCCESS);
    setLastResult({
      name: result.studentName ?? "Sinh viên",
      studentCode: result.studentCode ?? "",
      confidence: result.confidenceScore,
      time: new Date(),
      method: result.method,
    });
    setMessage(`Chào mừng ${result.studentName}!`);
    scheduleResume(5000);
  };

  // ── Tự động tiếp tục scan sau delay ─────────────────────────────────────────
  const scheduleResume = (delay = 3000) => {
    setTimeout(() => {
      setStatus(STATUS.READY);
      setFaceDetected(false);
      setMessage("Camera sẵn sàng. Nhìn thẳng vào camera để check-in.");
      startScanLoop();
    }, delay);
  };

  return (
    <div style={styles.page}>
      <style>{CSS}</style>

      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>

          {/* 🎯 NÚT QUAY LẠI ĐÃ ĐƯỢC ĐỘP STYLE THUẦN SIÊU MƯỢT */}
          {onBack && (
            <button
              onClick={onBack}
              type="button"
              style={{
                marginRight: "12px",
                padding: "6px 12px",
                background: "rgba(2, 6, 23, 0.8)", // Nền dark slate mờ
                border: "1px solid rgba(255, 255, 255, 0.1)",
                borderRadius: "8px",
                color: "#cbd5e1",                  // Chữ xám sáng
                fontSize: "12px",
                fontFamily: "'Inter', sans-serif",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                cursor: "pointer",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.3)",
                transition: "all 0.2s ease",
              }}
              // Hiệu ứng hover nhẹ nhàng bằng JS
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(15, 23, 42, 0.9)";
                e.currentTarget.style.color = "#ffffff";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(2, 6, 23, 0.8)";
                e.currentTarget.style.color = "#cbd5e1";
              }}
            >
              ⬅ Quay lại
            </button>
          )}

          <div style={styles.logo}>FPT</div>
          <div>
            <div style={styles.headerTitle}>Smart Check-In</div>
            <div style={styles.headerSub}>{eventTitle}</div>
          </div>
        </div>
        <StatusPill status={status} />
      </div>

      {/* Main layout */}
      <div style={styles.main}>

        {/* Camera panel */}
        <div style={styles.cameraPanel}>
          <CameraFrame
            videoRef={videoRef}
            status={status}
            faceDetected={faceDetected}
          />
          <canvas ref={canvasRef} style={{ display: "none" }} />

          {/* Message bar */}
          <div style={{ ...styles.msgBar, ...getStatusColor(status) }}>
            <StatusIcon status={status} />
            <span style={styles.msgText}>{message}</span>
          </div>
        </div>

        {/* Info panel */}
        <div style={styles.infoPanel}>
          <EventInfo eventId={eventId} eventTitle={eventTitle} scanCount={scanCount} />

          {lastResult && (
            <ResultCard result={lastResult} status={status} />
          )}

          <InstructionCard />
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
//  Sub-components (Giữ nguyên giao diện đẹp của bồ)
// ══════════════════════════════════════════════════════════════════

function CameraFrame({ videoRef, status, faceDetected }) {
  const borderColor = {
    [STATUS.SUCCESS]: "#22c55e",
    [STATUS.DUPLICATE]: "#f59e0b",
    [STATUS.DENIED]: "#ef4444",
    [STATUS.SCANNING]: "#3b82f6",
    [STATUS.READY]: faceDetected ? "#3b82f6" : "#374151",
  }[status] ?? "#374151";

  const isAnimating = status === STATUS.SCANNING;

  return (
    <div style={{ ...styles.cameraWrap, boxShadow: `0 0 0 3px ${borderColor}` }}>
      {["tl", "tr", "bl", "br"].map((pos) => (
        <div key={pos} style={{ ...styles.corner, ...cornerPos[pos], borderColor }} />
      ))}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={styles.video}
      />

      {isAnimating && (
        <div style={styles.scanLine} />
      )}

      {(status === STATUS.SUCCESS || status === STATUS.DENIED || status === STATUS.DUPLICATE) && (
        <div style={{ ...styles.overlay, background: overlayBg[status] }}>
          <div style={styles.overlayIcon}>{overlayIcon[status]}</div>
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const cfg = {
    [STATUS.LOADING]: { label: "Đang tải", color: "#6b7280", bg: "#1f2937" },
    [STATUS.READY]: { label: "Sẵn sàng", color: "#22c55e", bg: "#052e16" },
    [STATUS.SCANNING]: { label: "Đang quét", color: "#3b82f6", bg: "#0c1d40" },
    [STATUS.SUCCESS]: { label: "Thành công", color: "#22c55e", bg: "#052e16" },
    [STATUS.DUPLICATE]: { label: "Đã check-in", color: "#f59e0b", bg: "#2d1e00" },
    [STATUS.DENIED]: { label: "Từ chối", color: "#ef4444", bg: "#2d0b0b" },
    [STATUS.ERROR]: { label: "Lỗi", color: "#ef4444", bg: "#2d0b0b" },
  }[status] ?? { label: status, color: "#9ca3af", bg: "#1f2937" };

  return (
    <div style={{ ...styles.pill, color: cfg.color, background: cfg.bg }}>
      <span style={{ ...styles.dot, background: cfg.color }} />
      {cfg.label}
    </div>
  );
}

function StatusIcon({ status }) {
  const icons = {
    [STATUS.LOADING]: "⏳",
    [STATUS.READY]: "📷",
    [STATUS.SCANNING]: "🔍",
    [STATUS.SUCCESS]: "✅",
    [STATUS.DUPLICATE]: "⚠️",
    [STATUS.DENIED]: "⛔",
    [STATUS.ERROR]: "❌",
  };
  return <span style={{ marginRight: 8, fontSize: 16 }}>{icons[status] ?? "ℹ️"}</span>;
}

function EventInfo({ eventId, eventTitle, scanCount }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>Thông tin sự kiện</div>
      <InfoRow label="Sự kiện" value={eventTitle} />
      <InfoRow label="Event ID" value={`#${eventId}`} />
      <InfoRow label="Lượt quét" value={scanCount.toString()} />
      <InfoRow label="Thiết bị" value={DEVICE_ID} mono />
    </div>
  );
}

function ResultCard({ result, status }) {
  const isSuccess = status === STATUS.SUCCESS;
  const accentColor = isSuccess ? "#22c55e" : status === STATUS.DUPLICATE ? "#f59e0b" : "#ef4444";

  return (
    <div style={{ ...styles.card, borderLeft: `3px solid ${accentColor}` }}>
      <div style={styles.cardTitle}>
        {isSuccess ? "✅ Check-in thành công" : "⚠️ Kết quả gần nhất"}
      </div>
      {result.name && <InfoRow label="Sinh viên" value={result.name} />}
      {result.studentCode && <InfoRow label="MSSV" value={result.studentCode} mono />}
      {result.confidence != null && (
        <InfoRow
          label="Độ tin cậy"
          value={`${(result.confidence * 100).toFixed(1)}%`}
        />
      )}
      <InfoRow
        label="Thời gian"
        value={result.time?.toLocaleTimeString("vi-VN") ?? ""}
      />
    </div>
  );
}

function InstructionCard() {
  const steps = [
    "Đứng trước camera ở khoảng cách 50–80cm",
    "Nhìn thẳng, đủ ánh sáng chiếu vào mặt",
    "Giữ nguyên 1–2 giây để hệ thống nhận diện",
    "Màn hình xanh = check-in thành công ✓",
  ];
  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>Hướng dẫn sử dụng</div>
      {steps.map((s, i) => (
        <div key={i} style={styles.step}>
          <span style={styles.stepNum}>{i + 1}</span>
          <span style={styles.stepText}>{s}</span>
        </div>
      ))}
    </div>
  );
}

function InfoRow({ label, value, mono }) {
  return (
    <div style={styles.infoRow}>
      <span style={styles.infoLabel}>{label}</span>
      <span style={{ ...styles.infoValue, fontFamily: mono ? "monospace" : "inherit" }}>
        {value}
      </span>
    </div>
  );
}

function getStatusColor(status) {
  const map = {
    [STATUS.SUCCESS]: { background: "#052e16", color: "#bbf7d0" },
    [STATUS.DUPLICATE]: { background: "#2d1e00", color: "#fde68a" },
    [STATUS.DENIED]: { background: "#2d0b0b", color: "#fecaca" },
    [STATUS.ERROR]: { background: "#2d0b0b", color: "#fecaca" },
    [STATUS.SCANNING]: { background: "#0c1d40", color: "#bfdbfe" },
    [STATUS.READY]: { background: "#111827", color: "#d1d5db" },
  };
  return map[status] ?? { background: "#111827", color: "#9ca3af" };
}

const overlayBg = {
  [STATUS.SUCCESS]: "rgba(5,46,22,0.82)",
  [STATUS.DUPLICATE]: "rgba(45,30,0,0.82)",
  [STATUS.DENIED]: "rgba(45,11,11,0.82)",
};
const overlayIcon = {
  [STATUS.SUCCESS]: "✅",
  [STATUS.DUPLICATE]: "⚠️",
  [STATUS.DENIED]: "⛔",
};

const cornerPos = {
  tl: { top: 8, left: 8, borderTopWidth: 3, borderLeftWidth: 3 },
  tr: { top: 8, right: 8, borderTopWidth: 3, borderRightWidth: 3 },
  bl: { bottom: 8, left: 8, borderBottomWidth: 3, borderLeftWidth: 3 },
  br: { bottom: 8, right: 8, borderBottomWidth: 3, borderRightWidth: 3 },
};

const styles = {
  page: {
    minHeight: "100vh",
    background: "#030712",
    color: "#f9fafb",
    fontFamily: "'DM Sans', 'IBM Plex Sans', sans-serif",
    display: "flex",
    flexDirection: "column",
    padding: "0 0 32px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 28px",
    borderBottom: "1px solid #1f2937",
    background: "#050c18",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 14,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 8,
    background: "linear-gradient(135deg,#f97316,#ea580c)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
    fontSize: 15,
    letterSpacing: ".04em",
    color: "#fff",
  },
  headerTitle: {
    fontWeight: 700,
    fontSize: 18,
    letterSpacing: "-.01em",
  },
  headerSub: {
    fontSize: 13,
    color: "#6b7280",
  },
  pill: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 14px",
    borderRadius: 999,
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: ".02em",
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    animation: "pulse 1.4s ease-in-out infinite",
  },
  main: {
    display: "flex",
    gap: 24,
    padding: "28px 28px 0",
    alignItems: "flex-start",
    flexWrap: "wrap",
  },
  cameraPanel: {
    flex: "1 1 480px",
    minWidth: 320,
    display: "flex",
    flexDirection: "column",
    gap: 12,
  },
  cameraWrap: {
    position: "relative",
    borderRadius: 16,
    overflow: "hidden",
    background: "#0b111e",
    aspectRatio: "16/9",
    transition: "box-shadow 0.4s ease",
  },
  video: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: "scaleX(-1)",
    display: "block",
  },
  corner: {
    position: "absolute",
    width: 22,
    height: 22,
    borderStyle: "solid",
    borderColor: "transparent",
    borderWidth: 0,
    borderRadius: 2,
    zIndex: 10,
    transition: "border-color 0.35s ease",
  },
  scanLine: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    background: "linear-gradient(90deg,transparent,#3b82f6,transparent)",
    animation: "scanDown 1.2s linear infinite",
    zIndex: 5,
  },
  overlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 72,
    zIndex: 20,
    animation: "fadeIn .25s ease",
  },
  overlayIcon: {
    animation: "scaleIn .3s cubic-bezier(.175,.885,.32,1.275)",
  },
  msgBar: {
    display: "flex",
    alignItems: "center",
    padding: "13px 18px",
    borderRadius: 10,
    border: "1px solid #1f2937",
    transition: "all 0.3s ease",
  },
  msgText: {
    fontSize: 14,
    fontWeight: 500,
  },
  infoPanel: {
    flex: "0 0 300px",
    minWidth: 260,
    display: "flex",
    flexDirection: "column",
    gap: 14,
  },
  card: {
    background: "#0d1626",
    border: "1px solid #1f2937",
    borderRadius: 12,
    padding: "16px 18px",
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: ".08em",
    textTransform: "uppercase",
    color: "#6b7280",
    marginBottom: 12,
  },
  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "6px 0",
    borderBottom: "1px solid #111827",
  },
  infoLabel: {
    fontSize: 13,
    color: "#9ca3af",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: 500,
    color: "#e5e7eb",
    maxWidth: 160,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  step: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
    padding: "5px 0",
  },
  stepNum: {
    width: 20,
    height: 20,
    borderRadius: "50%",
    background: "#1d4ed8",
    color: "#bfdbfe",
    fontSize: 11,
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  stepText: {
    fontSize: 13,
    color: "#9ca3af",
    lineHeight: 1.5,
  },
};