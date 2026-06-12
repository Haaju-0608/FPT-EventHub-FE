import { useState, useRef, useEffect, useCallback } from "react";
import * as faceapi from "face-api.js";

const API_BASE = import.meta.env.VITE_API_BASE ?? "";
const MODEL_URL = "/models";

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

// 🌟 VỊ TRÍ 1: Đã nhận thêm prop onSuccess từ App.jsx truyền xuống
export default function FaceRegistration({ onBack, onSuccess }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [step, setStep] = useState("loading");   // loading|camera|capture|confirm|uploading|done|error
  const [message, setMessage] = useState("Đang tải model...");
  const [capturedImg, setCapturedImg] = useState(null);   // base64 preview
  const [faceVector, setFaceVector] = useState(null);   // float[128]
  const [faceScore, setFaceScore] = useState(null);
  const [liveScore, setLiveScore] = useState(null);   // score từ camera live
  const pingRef = useRef(null);

  // Load models + camera
  useEffect(() => {
    const init = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        await startCamera();
        setStep("camera");
        setMessage("Nhìn thẳng vào camera rồi nhấn 'Chụp ảnh'.");
      } catch (e) {
        setStep("error");
        setMessage("Lỗi: " + e.message);
      }
    };
    init();
    return () => { stopCamera(); clearInterval(pingRef.current); };
  }, []);

  // Live face detection ping (cập nhật score hiển thị)
  useEffect(() => {
    if (step !== "camera") return;
    pingRef.current = setInterval(async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      const det = await faceapi
        .detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.4 }))
        .withFaceLandmarks(true);
      setLiveScore(det ? +(det.detection.score * 100).toFixed(0) : null);
    }, 600);
    return () => clearInterval(pingRef.current);
  }, [step]);

  const startCamera = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false,
    });
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
  };

  // Chụp ảnh + tính vector
  const handleCapture = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    setMessage("Đang phân tích khuôn mặt...");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);

    const detection = await faceapi
      .detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.5 }))
      .withFaceLandmarks(true)
      .withFaceDescriptor();

    if (!detection) {
      setMessage("⚠️ Không phát hiện khuôn mặt. Hãy nhìn thẳng và thử lại.");
      return;
    }

    if (detection.detection.score < 0.75) {
      setMessage(`⚠️ Ảnh chưa đủ rõ (${(detection.detection.score * 100).toFixed(0)}%). Cải thiện ánh sáng và thử lại.`);
      return;
    }

    const imageDataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedImg(imageDataUrl);
    setFaceVector(Array.from(detection.descriptor));
    setFaceScore(+(detection.detection.score * 100).toFixed(1));
    setStep("confirm");
    setMessage("Xem lại ảnh và xác nhận để lưu.");
  }, []);

  // Gửi vector lên cổng lưu hồ sơ sinh viên
  const handleConfirm = async () => {
    setStep("uploading");
    setMessage("Đang lưu hồ sơ khuôn mặt...");

    try {
      const token = localStorage.getItem("access_token") ?? "";

      const res = await fetch(`${API_BASE}/api/v1/users/face-profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          faceVector,                         // Mảng float[128]
          faceImageBase64: capturedImg,       // Gửi chuỗi base64 của ảnh chụp lên BE xử lý
          modelVersion: "face-api-tiny-v1"    // Gửi thông tin model AI sử dụng
        }),
      });

      if (res.ok) {
        setStep("done");
        setMessage("✅ Đã lưu hồ sơ khuôn mặt thành công!");

        // 🌟 VỊ TRÍ 2: Kích hoạt báo hiệu thành công ngược lên App.jsx để cập nhật State ngay lập tức
        if (typeof onSuccess === "function") {
          onSuccess();
        }

      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Server báo lỗi mã: ${res.status}`);
      }
    } catch (e) {
      setStep("error");
      setMessage("Lỗi lưu hồ sơ: " + e.message);
    }
  };

  const handleRetake = () => {
    setCapturedImg(null);
    setFaceVector(null);
    setFaceScore(null);
    setStep("camera");
    setMessage("Nhìn thẳng vào camera rồi nhấn 'Chụp ảnh'.");
  };

  return (
    <div style={{ ...styles.wrap, position: "relative" }}>
      <style>{CSS}</style>

      {onBack && (
        <button
          onClick={onBack}
          type="button"
          style={{
            position: "absolute",
            top: "24px",
            left: "24px",
            zIndex: 50,
            padding: "8px 16px",
            background: "rgba(2, 6, 23, 0.85)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            borderRadius: "12px",
            color: "#cbd5e1",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            cursor: "pointer",
            boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
            transition: "all 0.2s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(15, 23, 42, 0.9)";
            e.currentTarget.style.color = "#ffffff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(2, 6, 23, 0.85)";
            e.currentTarget.style.color = "#cbd5e1";
          }}
        >
          ⬅ Quay lại Trang chủ
        </button>
      )}

      <div style={styles.card}>
        {/* Title */}
        <div style={styles.titleRow}>
          <div style={styles.titleIcon}>👤</div>
          <div>
            <div style={styles.title}>Đăng ký khuôn mặt</div>
            <div style={styles.sub}>Dùng để check-in AI tự động tại sự kiện</div>
          </div>
        </div>

        {/* Steps indicator */}
        <StepBar current={step} />

        {/* Camera / Preview */}
        <div style={styles.camArea}>
          {/* Camera live (ẩn khi đã chụp) */}
          <div style={{ display: step === "camera" ? "block" : "none", position: "relative" }}>
            <video
              ref={videoRef}
              autoPlay playsInline muted
              style={styles.video}
            />
            {/* Face score indicator */}
            {liveScore !== null && (
              <div style={{
                ...styles.liveScore,
                background: liveScore >= 75 ? "#052e16" : "#2d1e00",
                color: liveScore >= 75 ? "#bbf7d0" : "#fde68a",
                borderColor: liveScore >= 75 ? "#166534" : "#92400e",
              }}>
                {liveScore >= 75 ? "✅" : "⚠️"} Khuôn mặt: {liveScore}%
              </div>
            )}
            {liveScore === null && (
              <div style={{ ...styles.liveScore, background: "#2d0b0b", color: "#fecaca", borderColor: "#991b1b" }}>
                ❌ Chưa phát hiện khuôn mặt
              </div>
            )}
          </div>

          {/* Preview ảnh đã chụp */}
          {capturedImg && step !== "camera" && (
            <div style={{ position: "relative" }}>
              <img
                src={capturedImg}
                alt="preview"
                style={{ ...styles.video, objectFit: "cover", transform: "scaleX(-1)" }}
              />
              {faceScore && (
                <div style={{ ...styles.liveScore, background: "#052e16", color: "#bbf7d0", borderColor: "#166534" }}>
                  ✅ Chất lượng: {faceScore}%
                </div>
              )}
            </div>
          )}

          {(step === "uploading" || step === "done" || step === "error") && !capturedImg && (
            <div style={styles.placeholder}>
              {step === "uploading" ? "⏳" : step === "done" ? "✅" : "❌"}
            </div>
          )}
        </div>

        <canvas ref={canvasRef} style={{ display: "none" }} />

        {/* Message */}
        <div style={{
          ...styles.msgBox,
          background: step === "done" ? "#052e16" :
            step === "error" ? "#2d0b0b" :
              step === "confirm" ? "#0c1d40" : "#111827",
          color: step === "done" ? "#bbf7d0" :
            step === "error" ? "#fecaca" :
              step === "confirm" ? "#bfdbfe" : "#9ca3af",
        }}>
          {message}
        </div>

        {/* Actions */}
        <div style={styles.actions}>
          {step === "camera" && (
            <button
              style={{ ...styles.btn, ...styles.btnPrimary }}
              onClick={handleCapture}
              disabled={!liveScore || liveScore < 75}
            >
              📸 Chụp ảnh
            </button>
          )}
          {step === "confirm" && (
            <>
              <button style={{ ...styles.btn, ...styles.btnGhost }} onClick={handleRetake}>
                🔄 Chụp lại
              </button>
              <button style={{ ...styles.btn, ...styles.btnPrimary }} onClick={handleConfirm}>
                ✅ Xác nhận lưu
              </button>
            </>
          )}
          {(step === "done" || step === "error") && (
            <button style={{ ...styles.btn, ...styles.btnGhost }} onClick={handleRetake}>
              🔄 Thử lại
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepBar({ current }) {
  const steps = [
    { key: "camera", label: "Chụp ảnh" },
    { key: "confirm", label: "Xác nhận" },
    { key: "uploading", label: "Lưu" },
    { key: "done", label: "Xong" },
  ];
  const idx = steps.findIndex((s) => s.key === current);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 0, margin: "16px 0 20px" }}>
      {steps.map((s, i) => (
        <div key={s.key} style={{ display: "flex", alignItems: "center", flex: 1 }}>
          <div style={{
            width: 28, height: 28, borderRadius: "50%", flexShrink: 0,
            display: "flex", alignItems: "center", justifycontent: "center",
            fontSize: 12, fontWeight: 700,
            background: i <= idx ? "#1d4ed8" : "#1f2937",
            color: i <= idx ? "#bfdbfe" : "#6b7280",
            border: i === idx ? "2px solid #3b82f6" : "2px solid transparent",
            transition: "all .3s",
          }}>
            {i < idx ? "✓" : i + 1}
          </div>
          {i < steps.length - 1 && (
            <div style={{
              flex: 1, height: 2,
              background: i < idx ? "#1d4ed8" : "#1f2937",
              transition: "background .3s",
            }} />
          )}
        </div>
      ))}
    </div>
  );
}

const styles = {
  wrap: {
    minHeight: "100vh",
    background: "#030712",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    fontFamily: "'DM Sans','IBM Plex Sans',sans-serif",
    color: "#f9fafb",
  },
  card: {
    width: "100%",
    maxWidth: 480,
    background: "#0d1626",
    border: "1px solid #1f2937",
    borderRadius: 16,
    padding: "24px 26px",
  },
  titleRow: { display: "flex", alignItems: "center", gap: 12, marginBottom: 4 },
  titleIcon: { fontSize: 32 },
  title: { fontSize: 18, fontWeight: 700 },
  sub: { fontSize: 13, color: "#6b7280" },
  camArea: {
    borderRadius: 12, overflow: "hidden",
    background: "#050c18", aspectRatio: "4/3",
    border: "1px solid #1f2937", position: "relative",
  },
  video: {
    width: "100%", height: "100%", objectFit: "cover",
    display: "block", transform: "scaleX(-1)",
  },
  placeholder: {
    display: "flex", alignItems: "center", justifycontent: "center",
    height: "100%", fontSize: 64,
  },
  liveScore: {
    position: "absolute", bottom: 10, left: 10,
    padding: "4px 10px", borderRadius: 6,
    fontSize: 12, fontWeight: 600, border: "1px solid",
  },
  msgBox: {
    margin: "14px 0 0", padding: "11px 14px",
    borderRadius: 8, fontSize: 14, fontWeight: 500,
  },
  actions: {
    display: "flex", gap: 10, marginTop: 14,
  },
  btn: {
    flex: 1, padding: "11px 0", borderRadius: 8,
    border: "none", fontSize: 14, fontWeight: 600,
    cursor: "pointer", transition: "all .2s",
  },
  btnPrimary: {
    background: "#1d4ed8", color: "#eff6ff",
  },
  btnGhost: {
    background: "#1f2937", color: "#9ca3af",
    border: "1px solid #374151",
  },
};