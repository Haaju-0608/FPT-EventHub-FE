/**
 * FPT Smart Check-In — Download face-api.js models
 * Chạy: node download-models.js
 *
 * Source: justadudewhohacks/face-api.js (repo gốc, đúng nhất)
 * CDN:    cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js/weights/
 */

const https = require("https");
const fs    = require("fs");
const path  = require("path");

// ✅ Đúng repo — justadudewhohacks, không phải vladmandic
const BASE_URL = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js/weights";
const OUT_DIR  = path.join(__dirname, "public", "models");

// ✅ Đủ 7 files cần thiết cho: detect + landmark + recognition
const FILES = [
  // ── TinyFaceDetector ───────────────────────────────────────────
  "tiny_face_detector_model-weights_manifest.json",
  "tiny_face_detector_model-shard1",

  // ── FaceLandmark68 Tiny (dùng .withFaceLandmarks(true)) ────────
  "face_landmark_68_tiny_model-weights_manifest.json",
  "face_landmark_68_tiny_model-shard1",

  // ── FaceRecognition (tính 128-dim embedding vector) ─────────────
  "face_recognition_model-weights_manifest.json",
  "face_recognition_model-shard1",
  "face_recognition_model-shard2",
];

// ── Tạo thư mục nếu chưa có ─────────────────────────────────────
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log(`📁 Tạo thư mục: ${OUT_DIR}\n`);
}

let done = 0;
let errors = 0;

function download(file) {
  const url     = `${BASE_URL}/${file}`;
  const outPath = path.join(OUT_DIR, file);

  // Bỏ qua nếu đã tải
  if (fs.existsSync(outPath)) {
    const size = (fs.statSync(outPath).size / 1024).toFixed(0);
    console.log(`✓ Đã có (${size} KB): ${file}`);
    if (++done === FILES.length) finish();
    return;
  }

  process.stdout.write(`⬇  Đang tải: ${file} ... `);

  https.get(url, (res) => {
    // Xử lý redirect (jsDelivr đôi khi redirect)
    if (res.statusCode === 301 || res.statusCode === 302) {
      process.stdout.write(`→ redirect\n`);
      https.get(res.headers.location, handleResponse(file, outPath));
      return;
    }
    handleResponse(file, outPath)(res);
  }).on("error", (err) => {
    console.error(`FAILED\n✗ Lỗi mạng: ${err.message}`);
    errors++;
    if (++done === FILES.length) finish();
  });
}

function handleResponse(file, outPath) {
  return (res) => {
    if (res.statusCode !== 200) {
      console.error(`FAILED (HTTP ${res.statusCode})`);
      errors++;
      if (++done === FILES.length) finish();
      return;
    }

    const out = fs.createWriteStream(outPath);
    let bytes = 0;
    res.on("data", (chunk) => { bytes += chunk.length; });
    res.pipe(out);
    out.on("finish", () => {
      const kb = (bytes / 1024).toFixed(0);
      console.log(`OK (${kb} KB)`);
      if (++done === FILES.length) finish();
    });
    out.on("error", (err) => {
      console.error(`WRITE ERROR: ${err.message}`);
      errors++;
      if (++done === FILES.length) finish();
    });
  };
}

function finish() {
  console.log("\n" + "─".repeat(50));
  if (errors === 0) {
    console.log("✅ Tải xong toàn bộ model!");
    console.log("   → Chạy tiếp: npm run dev");
  } else {
    console.log(`⚠️  ${errors} file lỗi — kiểm tra mạng và chạy lại.`);
    console.log("   Hoặc tải thủ công tại:");
    console.log("   https://github.com/justadudewhohacks/face-api.js/tree/master/weights");
  }
  console.log("─".repeat(50));
}

// ── Bắt đầu tải ─────────────────────────────────────────────────
console.log("🔽 FPT Check-In — Downloading face-api.js models");
console.log(`📂 Lưu vào: ${OUT_DIR}`);
console.log(`📡 Source:  ${BASE_URL}\n`);
FILES.forEach(download);
