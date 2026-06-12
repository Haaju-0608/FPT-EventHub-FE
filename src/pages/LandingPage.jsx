// src/pages/LandingPage.jsx
import { useState, useEffect } from "react";
import { getEvents } from "../services/api";
import "./LandingPage.css";

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("vi-VN", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
}
function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}
function slotPct(cur, max) { return Math.min(100, Math.round(cur / max * 100)); }
function slotsLeft(cur, max) { return max - cur; }

// ─── Component ────────────────────────────────────────────────────────────────
export default function LandingPage({
  userRole = "Guest",
  onNavigateToAuth,
  onNavigateToFaceReg,
  onNavigateToCheckIn,
  onNavigateToDashboard,
  onNavigateToProfile,
  onLogout,
  onNavigateToEventDetail // 🌟 CẬP NHẬT: Nhận thêm prop chuyển sang trang chi tiết sự kiện
}) {
  const [events, setEvents] = useState([]);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        setUser({ fullName: savedUser });
      }
    }

    getEvents().then((r) => setEvents(r?.data || []));
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const currentRole = localStorage.getItem("userRole") || userRole;

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      localStorage.removeItem("userRole");
      window.location.reload();
    }
    setUser(null);
  };

  const FEATURES = [
    {
      icon: "⚡",
      title: "Vé QR Siêu tốc",
      desc: "Đăng ký trong 3 giây, nhận QR động được ký số. Quét tại cổng — vào ngay, không chờ đợi.",
      tag: "INSTANT",
      iconBg: "rgba(249,115,22,.15)",
      shadow: "rgba(249,115,22,.4)",
      glow: "radial-gradient(ellipse at top left,rgba(249,115,22,.08) 0%,transparent 60%)",
      border: "rgba(249,115,22,.25)",
      tagBg: "rgba(249,115,22,.12)",
      tagColor: "#fb923c",
    },
    {
      icon: "🤖",
      title: "Điểm danh Face ID AI",
      desc: "Camera AI nhận diện khuôn mặt với độ chính xác 95%+. Check-in không chạm, không thẻ, không hàng đợi.",
      tag: "AI POWERED",
      iconBg: "rgba(59,130,246,.15)",
      shadow: "rgba(59,130,246,.4)",
      glow: "radial-gradient(ellipse at top left,rgba(59,130,246,.08) 0%,transparent 60%)",
      border: "rgba(59,130,246,.25)",
      tagBg: "rgba(59,130,246,.12)",
      tagColor: "#60a5fa",
    },
    {
      icon: "📊",
      title: "Quản lý Sự kiện",
      desc: "Dashboard realtime cho BTC: xem ai đã vào, xuất Excel, gửi thông báo hàng loạt — mọi thứ trong tầm tay.",
      tag: "DASHBOARD",
      iconBg: "rgba(34,197,94,.15)",
      shadow: "rgba(34,197,94,.4)",
      glow: "radial-gradient(ellipse at top left,rgba(34,197,94,.08) 0%,transparent 60%)",
      border: "rgba(34,197,94,.25)",
      tagBg: "rgba(34,197,94,.12)",
      tagColor: "#4ade80",
    },
  ];

  const STATS = [
    { number: "200+", label: "Sự kiện / Năm" },
    { number: "50K+", label: "Lượt check-in" },
    { number: "15K", label: "Sinh viên FPT" },
    { number: "99.2%", label: "Uptime AI" },
  ];

  return (
    <div className="lp-root">
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />

      {/* ── Navbar ── */}
      <nav className="nav" style={{ boxShadow: scrolled ? "0 4px 40px rgba(0,0,0,.4)" : "none" }}>
        <div className="nav-logo">FPTEventHub</div>
        <div className="nav-links">
          <span className="nav-link" onClick={() => document.getElementById("events")?.scrollIntoView({ behavior: "smooth" })}>Sự kiện</span>
          <span className="nav-link" onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}>Tính năng</span>

          {currentRole !== "Student" && currentRole !== "Guest" && onNavigateToCheckIn && (
            <span className="nav-link" onClick={onNavigateToCheckIn} style={{ color: "#fb923c" }}>📷 Check-in</span>
          )}

          {currentRole !== "Student" && currentRole !== "Guest" && onNavigateToDashboard && (
            <span className="nav-link" onClick={onNavigateToDashboard} style={{ color: "#f97316", fontWeight: "bold", cursor: "pointer" }}>
              💼 Quản lý
            </span>
          )}

          {user ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span
                className="nav-link"
                onClick={onNavigateToProfile}
                style={{ color: "#4ade80", fontWeight: "600", cursor: "pointer" }}
                title="Bấm để xem hồ sơ cá nhân của bồ"
              >
                👋 {user.fullName || user.username || user.name || "Thành viên"}
              </span>
              <button className="nav-btn nav-btn-ghost" onClick={handleLogout}>Đăng xuất</button>
            </div>
          ) : (
            <>
              <button className="nav-btn nav-btn-ghost" onClick={onNavigateToAuth}>Đăng nhập</button>
              <button className="nav-btn nav-btn-primary" onClick={onNavigateToAuth}>Đăng ký</button>
            </>
          )}
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-eyebrow">
          <span className="hero-dot" />
          AI-Powered Event Management · FPT University
        </div>
        <h1 className="hero-title">
          <span className="hero-title-line1">FPT Kỷ nguyên</span>
          <span className="hero-title-line2">Sự kiện AI</span>
        </h1>
        <p className="hero-desc">
          Hệ thống quản lý sự kiện thông minh đầu tiên tại FPT — tích hợp Face ID AI,
          vé QR động và dashboard realtime cho toàn bộ hệ sinh thái sự kiện.
        </p>
        <div className="hero-cta">
          <button className="cta-primary" onClick={() => document.getElementById("events")?.scrollIntoView({ behavior: "smooth" })}>
            <span>⚡</span>
            Khám phá ngay
          </button>

          {currentRole !== "Guest" && onNavigateToFaceReg && (
            <button className="cta-secondary" onClick={onNavigateToFaceReg}>
              <span>🤖</span>
              Đăng ký Face ID
            </button>
          )}

          {currentRole !== "Student" && currentRole !== "Guest" && onNavigateToCheckIn && (
            <button className="cta-ghost" onClick={onNavigateToCheckIn}>
              <span>📷</span>
              Điểm danh Camera
            </button>
          )}
        </div>
        <div className="hero-scroll">
          <div className="scroll-line" />
          SCROLL
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div className="stats-grid">
            {STATS.map((s) => (
              <div className="stat-card" key={s.label}>
                <div className="stat-number">{s.number}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="section" id="features">
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div className="section-label">// FEATURES</div>
          <h2 className="section-title">Công nghệ đỉnh cao<br />trong tầm tay bạn</h2>
          <p className="section-sub">Ba trụ cột công nghệ tạo nên trải nghiệm sự kiện hoàn toàn mới tại FPT University.</p>
          <div className="features-grid">
            {FEATURES.map((f) => (
              <div
                className="feat-card"
                key={f.title}
                style={{
                  "--feat-glow": f.glow,
                  "--feat-border": f.border,
                  "--feat-icon-bg": f.iconBg,
                  "--feat-shadow": f.shadow,
                  "--feat-tag-bg": f.tagBg,
                  "--feat-tag-color": f.tagColor,
                }}
              >
                <div className="feat-icon">{f.icon}</div>
                <div className="feat-title">{f.title}</div>
                <div className="feat-desc">{f.desc}</div>
                <span className="feat-tag">{f.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Events ── */}
      <section className="section" id="events">
        <div style={{ maxWidth: 1100, margin: "0 auto" }}>
          <div className="section-label">// UPCOMING EVENTS</div>
          <h2 className="section-title">Sự kiện sắp diễn ra</h2>
          <p className="section-sub">Đăng ký ngay — slot có hạn, QR vé gửi tức thì về email.</p>
          <div className="events-grid">
            {Array.isArray(events) && events.map((ev, index) => {
              const targetId = ev.id ?? ev.eventId ?? index; // Định danh ID chuẩn của sự kiện
              const pct = slotPct(ev.currentRegistered, ev.maxCapacity);
              const left = slotsLeft(ev.currentRegistered, ev.maxCapacity);
              const full = left <= 0;
              const hot = pct >= 80;

              return (
                <div
                  className="ev-card shadow-lg transition-all hover:scale-[1.02]"
                  key={targetId}
                  onClick={() => onNavigateToEventDetail && onNavigateToEventDetail(targetId)}
                  style={{ cursor: "pointer" }} // Biến cả card thành vùng click được để tăng trải nghiệm UX
                >
                  <div className="ev-banner" style={{ background: ev.bannerGradient }}>
                    <div className="ev-banner-inner" style={{
                      background: `radial-gradient(ellipse at center,${ev.accentColor}22 0%,transparent 70%)`,
                    }} />
                    <div className="ev-banner-text">{ev.title}</div>
                    <div className="ev-category" style={{ color: ev.accentColor }}>
                      {ev.category}
                    </div>
                    {hot && !full && (
                      <div style={{
                        position: "absolute", top: 14, right: 14,
                        padding: "3px 8px", borderRadius: 5,
                        background: "rgba(239,68,68,.2)", color: "#f87171",
                        border: "1px solid rgba(239,68,68,.3)",
                        fontSize: 11, fontWeight: 700, fontFamily: "'Space Mono',monospace",
                      }}>🔥 HOT</div>
                    )}
                    {full && (
                      <div style={{
                        position: "absolute", top: 14, right: 14,
                        padding: "3px 8px", borderRadius: 5,
                        background: "rgba(100,116,139,.3)", color: "#94a3b8",
                        border: "1px solid rgba(100,116,139,.3)",
                        fontSize: 11, fontWeight: 700, fontFamily: "'Space Mono',monospace",
                      }}>HẾT SLOT</div>
                    )}
                  </div>

                  <div className="ev-body">
                    <div className="ev-title">{ev.title}</div>
                    <div className="ev-sub">{ev.subtitle}</div>
                    <div className="ev-meta">
                      <div className="ev-meta-row">
                        <span className="ev-meta-icon">📅</span>
                        <span>{formatDate(ev.startTime)} · {formatTime(ev.startTime)}</span>
                      </div>
                      <div className="ev-meta-row">
                        <span className="ev-meta-icon">📍</span>
                        <span>{ev.location}</span>
                      </div>
                      <div className="ev-meta-row">
                        <span className="ev-meta-icon">🏢</span>
                        <span>{ev.organizer}</span>
                      </div>
                    </div>

                    <div className="ev-tags">
                      {ev.tags?.map((t, idx) => (
                        <span className="ev-tag" key={idx}>{t}</span>
                      ))}
                    </div>

                    <div className="ev-progress-wrap">
                      <div className="ev-progress-header">
                        <span className="ev-progress-label">Đã đăng ký</span>
                        <span className="ev-progress-count" style={{ color: full ? "#ef4444" : hot ? "#f97316" : ev.accentColor }}>
                          {full ? "Đầy" : `Còn ${left} slot`}
                        </span>
                      </div>
                      <div className="ev-progress-bar">
                        <div className="ev-progress-fill" style={{
                          width: `${pct}%`,
                          background: full
                            ? "#ef4444"
                            : `linear-gradient(90deg,${ev.accentColor},${ev.accentColor}cc)`,
                          boxShadow: `0 0 8px ${ev.accentColor}66`,
                        }} />
                      </div>
                      <div style={{ marginTop: 4, fontSize: 11, color: "#334155", textAlign: "right" }}>
                        {ev.currentRegistered}/{ev.maxCapacity} người
                      </div>
                    </div>

                    {/* 🌟 CẬP NHẬT: Hành động click nút bấm chuyển thẳng tới EventDetail */}
                    <button
                      className="ev-register-btn"
                      onClick={(e) => {
                        e.stopPropagation(); // Ngăn lỗi nổi bọt sự kiện lên thẻ cha

                        // Test xem có nhận được hàm không
                        if (onNavigateToEventDetail) {
                          console.log("Đang chuyển sang trang chi tiết của Event ID:", targetId);
                          onNavigateToEventDetail(targetId);
                        } else {
                          alert("Ủa bồ ơi, quên truyền prop onNavigateToEventDetail ở file App.jsx kìa!");
                        }
                      }}
                      style={{
                        background: full
                          ? "rgba(255,255,255,.04)"
                          : `linear-gradient(135deg,${ev.accentColor}dd,${ev.accentColor})`,
                        color: full ? "#475569" : "#fff",
                        cursor: "pointer",
                        boxShadow: full ? "none" : `0 0 20px ${ev.accentColor}44`,
                      }}
                    >
                      {full ? "Xem thông tin" : "Xem chi tiết →"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="footer">
        <div className="footer-brand">FPTEventHub</div>
        <div className="footer-copy">© 2026 FPT University · AI-Powered Event Platform · SWD392</div>
        <div style={{ display: "flex", gap: 16 }}>
          {user ? (
            <span style={{ fontSize: 13, color: "#475569", fontWeight: "500" }}>Hệ thống đã sẵn sàng ✨</span>
          ) : (
            <>
              <button className="nav-btn nav-btn-ghost" style={{ fontSize: 13 }} onClick={onNavigateToAuth}>Đăng nhập</button>
              <button className="nav-btn nav-btn-primary" style={{ fontSize: 13 }} onClick={onNavigateToAuth}>Đăng ký ngay</button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}