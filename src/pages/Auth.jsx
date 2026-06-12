import { useState, useEffect } from "react";
import { login, register, getCampuses } from "../services/api";
import "./Auth.css"; // 🌟 Import trực tiếp file CSS đã tách biệt sạch sẽ

export default function Auth({ onLoginSuccess, onBackToHome }) {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [campuses, setCampuses] = useState([]);

  // Form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [campus, setCampus] = useState("");

  // Gọi danh sách cơ sở khi component Mount
  useEffect(() => {
    getCampuses().then((r) => setCampuses(r.data || []));
  }, []);

  const resetForm = () => {
    setEmail(""); setPassword(""); setFullName("");
    setStudentCode(""); setCampus("");
    setError(""); setSuccess("");
  };

  const switchTab = (toLogin) => {
    setIsLogin(toLogin);
    resetForm();
  };

  // 🛠️ HÀM ĐỒNG BỘ LOCALSTORAGE SAU KHI THÀNH CÔNG (Đã bổ sung phân quyền Admin)
  const syncUserData = (resData) => {
    if (!resData) return;

    // Lấy thông tin user từ res.data.user
    const userData = resData.user || resData;

    // 🌟 1. XỬ LÝ ROLE DẠNG SỐ TỪ BACKEND TRẢ VỀ CHUẨN C# ENUM:
    // 0: Student, 1: Organizer, 2: Admin
    let role = "Student";
    if (userData.role === 2 || userData.role === "Admin") {
      role = "Admin";
    } else if (userData.role === 1 || userData.role === "Organizer") {
      role = "Organizer";
    } else {
      role = "Student";
    }

    // 🌟 2. TRÍCH XUẤT ACCESSTOKEN CHUẨN TỪ API BACKEND:
    const finalToken = resData.accessToken || resData.token || "";

    // 🌟 3. LƯU VÀO LOCALSTORAGE
    localStorage.setItem("token", finalToken);
    localStorage.setItem("accessToken", finalToken);
    localStorage.setItem("user", JSON.stringify(userData));
    localStorage.setItem("userRole", role); // Lưu chuỗi chữ "Admin", "Organizer" hoặc "Student"

    // Debug xem lúc Đăng nhập/Đăng ký ghi nhận đúng chưa nha bồ
    console.log("Đã đồng bộ Auth thành công vào LocalStorage:", {
      token: finalToken,
      userRole: role,
      user: userData
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!email || !password) { setError("Vui lòng nhập đầy đủ email và mật khẩu."); return; }
    setLoading(true);
    try {
      const res = await login(email, password);

      // 🌟 Tiến hành đồng bộ token, thông tin user và userRole
      syncUserData(res?.data);

      setSuccess("Đăng nhập thành công! Đang chuyển hướng...");
      setTimeout(() => onLoginSuccess?.(res.data), 1200);
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError(""); setSuccess("");
    if (!fullName || !studentCode || !email || !password || !campus) {
      setError("Vui lòng điền đầy đủ tất cả các trường."); return;
    }
    if (password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự."); return;
    }
    setLoading(true);
    try {
      const res = await register({ email, password, fullName, studentCode, campus });

      // 🌟 Tiến hành đồng bộ tương tự khi đăng ký xong vào thẳng trang chủ
      syncUserData(res?.data);

      setSuccess("Đăng ký thành công! Đang chuyển hướng...");
      setTimeout(() => onLoginSuccess?.(res.data), 1200);
    } catch (err) {
      setError(err.message || "Đăng ký thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-root">
      <div className="auth-bg-grid" />
      <div className="auth-orb-1" />
      <div className="auth-orb-2" />

      <div className="auth-card">
        {onBackToHome && (
          <button className="auth-back" onClick={onBackToHome}>
            ← Quay lại Trang chủ
          </button>
        )}

        <div className="auth-logo">FPTEventHub</div>
        <div className="auth-tagline">// AI-POWERED EVENT PLATFORM</div>

        <div className="auth-tabs">
          <button
            className={`auth-tab ${isLogin ? "auth-tab-active" : "auth-tab-inactive"}`}
            onClick={() => switchTab(true)}
          >
            Đăng nhập
          </button>
          <button
            className={`auth-tab ${!isLogin ? "auth-tab-active" : "auth-tab-inactive"}`}
            onClick={() => switchTab(false)}
          >
            Đăng ký
          </button>
        </div>

        {isLogin && (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="field">
              <div className="field-label">Email FPT</div>
              <div className="field-wrap">
                <span className="field-icon">✉️</span>
                <input
                  className="field-input"
                  type="email"
                  placeholder="Nhập email của bạn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="field">
              <div className="field-label">Mật khẩu</div>
              <div className="field-wrap">
                <span className="field-icon">🔐</span>
                <input
                  className="field-input"
                  type={showPw ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ paddingRight: 44 }}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(!showPw)}>
                  {showPw ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            {error && <div className="auth-error">⚠️ {error}</div>}
            {success && <div className="auth-success">✅ {success}</div>}

            <button className="auth-submit" disabled={loading}>
              {loading ? <span className="spinner" /> : "Đăng nhập →"}
            </button>

            <div className="auth-divider">hoặc</div>

            <div className="auth-hint">
              Chưa có tài khoản?{" "}
              <span onClick={() => switchTab(false)}>Đăng ký ngay</span>
            </div>

            <div className="auth-badge">
              🔒 Chỉ chấp nhận email @fpt.edu.vn · @fe.edu.vn
            </div>
          </form>
        )}

        {!isLogin && (
          <form className="auth-form" onSubmit={handleRegister}>
            <div className="auth-form-row">
              <div className="field">
                <div className="field-label">Họ và Tên</div>
                <div className="field-wrap">
                  <span className="field-icon">👤</span>
                  <input
                    className="field-input"
                    type="text"
                    placeholder="Nguyễn Văn A"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <div className="field-label">MSSV</div>
                <div className="field-wrap">
                  <span className="field-icon">🎓</span>
                  <input
                    className="field-input"
                    type="text"
                    placeholder="Mã số sinh viên"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                    maxLength={10}
                  />
                </div>
              </div>
            </div>

            <div className="field">
              <div className="field-label">Email FPT</div>
              <div className="field-wrap">
                <span className="field-icon">✉️</span>
                <input
                  className="field-input"
                  type="email"
                  placeholder="Ví dụ: name@fpt.edu.vn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="field">
              <div className="field-label">Cơ sở Campus</div>
              <div className="field-wrap">
                <span className="field-icon">🏫</span>
                <select
                  className="field-select"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                >
                  <option value="" disabled>— Chọn cơ sở của bạn —</option>
                  {campuses.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <div className="field-label">Mật khẩu</div>
              <div className="field-wrap">
                <span className="field-icon">🔐</span>
                <input
                  className="field-input"
                  type={showPw ? "text" : "password"}
                  placeholder="Ít nhất 8 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  style={{ paddingRight: 44 }}
                />
                <button type="button" className="pw-toggle" onClick={() => setShowPw(!showPw)}>
                  {showPw ? "🙈" : "👁️"}
                </button>
              </div>
              {password.length > 0 && (
                <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} style={{
                      flex: 1, height: 3, borderRadius: 999,
                      background: password.length >= i * 2
                        ? (password.length >= 8 ? "#22c55e" : password.length >= 6 ? "#f97316" : "#ef4444")
                        : "rgba(255,255,255,.1)",
                      transition: "background .3s",
                    }} />
                  ))}
                  <span style={{
                    fontSize: 11, color: password.length >= 8 ? "#4ade80" : password.length >= 6 ? "#fb923c" : "#f87171",
                    marginLeft: 6, whiteSpace: "nowrap",
                  }}>
                    {password.length >= 8 ? "Mạnh ✓" : password.length >= 6 ? "Trung bình" : "Yếu"}
                  </span>
                </div>
              )}
            </div>

            {error && <div className="auth-error">⚠️ {error}</div>}
            {success && <div className="auth-success">✅ {success}</div>}

            <button className="auth-submit" disabled={loading}>
              {loading ? <span className="spinner" /> : "Tạo tài khoản →"}
            </button>

            <div className="auth-hint">
              Đã có tài khoản?{" "}
              <span onClick={() => switchTab(true)}>Đăng nhập</span>
            </div>

            <div className="auth-badge">
              🔒 Mật khẩu được bảo mật cao
            </div>
          </form>
        )}
      </div>
    </div>
  );
}