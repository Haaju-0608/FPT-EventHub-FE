# FPT Smart Check-In — ReactJS Camera AI

Trang web check-in khuôn mặt dùng `face-api.js` (chạy 100% trên Browser)
kết nối vào .NET API `/api/v1/checkin/face-scan`.

---

## Cài đặt

```bash
npm install
cp .env.example .env       # Sửa VITE_API_BASE sang URL .NET của bạn
npm run dev                # Mở http://localhost:3000
```

---

## Download model face-api.js

Model AI cần đặt trong thư mục `public/models/`.

```bash
# Cách 1 — script tự động
node download-models.js

# Cách 2 — tải thủ công từ:
# https://github.com/vladmandic/face-api/tree/master/model
# Cần 3 bộ model (mỗi bộ gồm file .json + .bin):
#   - tiny_face_detector_model
#   - face_landmark_68_tiny_model
#   - face_recognition_model
```

Sau khi download, cấu trúc thư mục:
```
public/
  models/
    tiny_face_detector_model-weights_manifest.json
    tiny_face_detector_model-shard1
    face_landmark_68_tiny_model-weights_manifest.json
    face_landmark_68_tiny_model-shard1
    face_recognition_model-weights_manifest.json
    face_recognition_model-shard1
    face_recognition_model-shard2
```

---

## Luồng hoạt động

### 📷 Trang Check-In (`CheckInCamera.jsx`)

```
Camera → face-api.js detect → float[128] vector
    → POST /api/v1/checkin/face-scan
    → Hiển thị kết quả (thành công / từ chối / lỗi)
    → Tự động quét tiếp sau 3–5 giây
```

**Xử lý từng response code từ .NET:**

| Server trả | Hành động |
|-----------|-----------|
| `success: true` | Màn xanh ✅, hiển thị tên + MSSV |
| `ALREADY_CHECKED_IN` | Màn vàng ⚠️, thông báo đã check-in |
| `CHECK_IN_SESSION_CLOSED` | Màn đỏ ⛔, cổng chưa mở |
| `NOT_REGISTERED` | Màn đỏ, không có đăng ký |
| `LOW_CONFIDENCE` | Tiếp tục scan, nhắc điều chỉnh |

### 👤 Trang Đăng ký mặt (`FaceRegistration.jsx`)

```
Camera live → Chụp ảnh → face-api.js tính vector
    → Xem preview + score chất lượng
    → POST /api/v1/face-profiles { faceVector: float[128] }
```

---

## Lưu ý tích hợp với .NET BE

1. **Đổi VECTOR(512) → VECTOR(128)** trong DB vì face-api.js sinh `float[128]`

   ```sql
   -- Migration script
   ALTER TABLE face_profiles
   ALTER COLUMN face_vector TYPE vector(128)
   USING face_vector::vector(128);
   ```

2. **Đổi entity C#:**
   ```csharp
   // FaceProfile.cs
   public float[] FaceVector { get; set; } = null!; // 128-dim
   ```

3. **CORS** — .NET phải allow origin `http://localhost:3000` khi dev.

4. **HTTPS** — Trình duyệt chỉ cho phép `getUserMedia` trên HTTPS
   hoặc `localhost`. Khi deploy production dùng HTTPS.

5. **Token** — Trang này đọc `localStorage.getItem("access_token")`.
   Tích hợp với auth flow của bạn để set token trước khi mở trang.

---

## Cấu trúc file

```
src/
  App.jsx              ← Entry, tab switcher
  CheckInCamera.jsx    ← Trang check-in realtime
  FaceRegistration.jsx ← Trang đăng ký khuôn mặt lần đầu
  main.jsx
public/
  models/              ← face-api.js model files (tải về)
.env                   ← VITE_API_BASE=http://localhost:64795
```
