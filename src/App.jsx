// src/App.jsx
import { useState, useEffect } from "react";
import LandingPage from "./pages/LandingPage";
import Auth from "./pages/Auth";
import FaceRegistration from "./components/FaceRegistration";
import CheckInCamera from "./components/CheckInCamera";
import OrganizerDashboard from "./pages/OrganizerDashboard";
import EventDetail from "./pages/EventDetail"; // ✨ ĐÃ BỔ SUNG DÒNG NÀY ĐỂ KHÔNG BỊ LỖI BỒ ƠI!
import AdminDashboard from "./pages/AdminDashboard";

export default function App() {
  const [screen, setScreen] = useState("landing");
  const [selectedEventId, setSelectedEventId] = useState(null);

  // 1. Quản lý quyền và Token
  const [userRole, setUserRole] = useState(() => localStorage.getItem("userRole") || "Guest");
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");

  // 2. State lưu thông tin User (Đọc từ localStorage ban đầu)
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try { return JSON.parse(savedUser); } catch { return { fullName: savedUser }; }
    }
    return null;
  });

  // 3. State phục vụ giao diện chỉnh sửa Profile thông tin chữ (Text)
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    organizationName: "",
    contactPhone: ""
  });

  // 4. State hiển thị Avatar & Banner hình ảnh
  const [avatarPreview, setAvatarPreview] = useState("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&q=80");
  const [bannerPreview, setBannerPreview] = useState("https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80");

  // Đồng bộ dữ liệu mỗi khi biến user thay đổi
  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || user.username || "",
        organizationName: user.organizationName || "",
        contactPhone: user.contactPhone || ""
      });
      if (user.avatarUrl) setAvatarPreview(user.avatarUrl);
      if (user.bannerUrl) setBannerPreview(user.bannerUrl);
    }
  }, [user]);

  // 🌟 HÀM 1: Lấy Profile mới nhất từ Backend (Khớp với [HttpGet("profile")])
  const fetchLatestProfile = async () => {
    if (!token) return;
    try {
      const res = await fetch("https://localhost:64795/api/v1/users/profile", {
        method: "GET",
        headers: { "Authorization": `Bearer ${token}` }
      });
      const result = await res.json();
      if (result.success || res.ok) {
        const profileData = result.data || result;
        setUser(profileData);
        localStorage.setItem("user", JSON.stringify(profileData));
      }
    } catch (err) {
      console.error("Lỗi lấy thông tin profile:", err);
    }
  };

  // Tự động kéo dữ liệu profile chuẩn từ BE khi người dùng vào trang profile
  useEffect(() => {
    if (screen === "profile") {
      fetchLatestProfile();
    }
  }, [screen]);

  // 🌟 HÀM 2: Gửi thông tin chữ lên Backend cập nhật (Khớp với [HttpPut("profile")])
  const handleSaveProfileText = async () => {
    try {
      console.log("Đang bắn dữ liệu cập nhật lên [PUT] api/v1/users/profile...", formData);

      // Khung xương gọi API thật (Mở ra khi bồ kết nối BE)
      /*
      const res = await fetch("https://localhost:64795/api/v1/users/profile", {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          fullName: formData.fullName,
          organizationName: formData.organizationName,
          contactPhone: formData.contactPhone
        })
      });

      const result = await res.json();
      if (res.ok) {
         alert("🎉 Cập nhật thông tin hồ sơ thành công!");
         setEditMode(false);
         fetchLatestProfile();
         return;
      }
      */

      // Giả lập lưu thành công ở Client:
      const mockUpdatedUser = { ...user, ...formData };
      setUser(mockUpdatedUser);
      localStorage.setItem("user", JSON.stringify(mockUpdatedUser));
      setEditMode(false);
      alert("🎉 [MOCK] Đã cập nhật thông tin chữ vào LocalStorage thành công!");

    } catch (err) {
      console.error("Lỗi cập nhật profile text:", err);
      alert("❌ Có lỗi xảy ra khi lưu thông tin.");
    }
  };

  // 🌟 HÀM 3: Upload Avatar lên Backend (Khớp với [HttpPost("avatar")])
  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5242880) { alert("❌ File dưới 5MB bồ ơi!"); return; }

    setAvatarPreview(URL.createObjectURL(file));

    const dataForm = new FormData();
    dataForm.append("file", file);

    try {
      console.log("Đang gọi API upload avatar [POST] api/v1/uploads/avatar...");
      /*
      const res = await fetch("https://localhost:64795/api/v1/uploads/avatar", {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}` },
        body: dataForm
      });
      if(res.ok) {
         alert("🎉 Cập nhật ảnh đại diện thành công!");
         fetchLatestProfile();
      }
      */
    } catch (err) { console.error(err); }
  };

  // 🌟 HÀM 4: Upload Banner dành riêng cho Organizer (Khớp với [HttpPost("events/{id}/banner")])
  const handleBannerChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5242880) { alert("❌ File bìa dưới 5MB bồ ơi!"); return; }

    setBannerPreview(URL.createObjectURL(file));
  };

  return (
    <div className="min-h-screen bg-[#030712] text-white font-sans selection:bg-orange-500 selection:text-white">

      {/* 1. TRANG LANDING PAGE */}
      {screen === "landing" && (
        <LandingPage
          userRole={userRole}
          onNavigateToAuth={() => setScreen("auth")}
          onNavigateToFaceReg={() => setScreen("face-reg")}
          onNavigateToCheckIn={() => setScreen("checkin")}
          onNavigateToDashboard={() => setScreen("dashboard")}
          onNavigateToProfile={() => setScreen("profile")}
          onLogout={() => {
            localStorage.clear();
            setUserRole("Guest");
            setToken("");
            setUser(null);
            setScreen("landing");
          }}
          // 🌟 THÊM CHÍNH XÁC 4 DÒNG NÀY VÀO NÈ BỒ ĐỂ KẾT NỐI SANG EVENT DETAIL:
          onNavigateToEventDetail={(id) => {
            setSelectedEventId(id);    // Lưu lại ID sự kiện để trang chi tiết lấy data
            setScreen("event-detail"); // Chuyển state màn hình sang trang chi tiết
          }}
        />
      )}

      {/* 2. TRANG ĐĂNG NHẬP / ĐĂNG KÝ */}
      {screen === "auth" && (
        <Auth
          onLoginSuccess={() => {
            alert("🎉 Đăng nhập thành công!");
            setUserRole(localStorage.getItem("userRole") || "Student");
            setToken(localStorage.getItem("token") || "");
            const savedUser = localStorage.getItem("user");
            if (savedUser) {
              try { setUser(JSON.parse(savedUser)); } catch { setUser({ fullName: savedUser }); }
            }
            const role = localStorage.getItem("userRole");
            if (role === "Admin") {
              setScreen("admin-dashboard"); // Đẩy Admin sang trang AdminDashboard
            } else if (role === "Organizer") {
              setScreen("dashboard");       // Đẩy Organizer sang trang OrganizerDashboard
            } else {
              setScreen("landing");
            }
          }}
          onBackToHome={() => setScreen("landing")}
        />
      )}

      {/* 3. CÁC SCREEN KHÁC */}
      {screen === "face-reg" && (
        <FaceRegistration
          onBack={() => setScreen("landing")}
          onSuccess={() => {
            const updatedUser = {
              ...user,
              hasFaceProfile: true,
              isFaceRegistered: true
            };
            setUser(updatedUser);
            localStorage.setItem("user", JSON.stringify(updatedUser));
          }}
        />
      )}

      {/* BỔ SUNG: ADMIN DASHBOARD */}
      {screen === "admin-dashboard" && (
        <AdminDashboard onBackToHome={() => setScreen("landing")} />
      )}

      {screen === "checkin" && userRole !== "Student" && userRole !== "Guest" && (
        <CheckInCamera onBack={() => setScreen("landing")} />
      )}

      {screen === "dashboard" && <OrganizerDashboard onBackToHome={() => setScreen("landing")} />}

      {/* 5. TRANG CHI TIẾT SỰ KIỆN (DÀNH CHO STUDENT) */}
      {screen === "event-detail" && (
        <EventDetail
          eventId={selectedEventId}
          token={token}
          user={user}
          userRole={userRole}
          onBack={() => setScreen("landing")}
          onNavigateToAuth={() => setScreen("auth")}
        />
      )}

      {/* 4. TRANG PROFILE SIÊU CẤP ĐẦY ĐỦ CẢ TEXT & ẢNH */}
      {screen === "profile" && (
        <div className="max-w-4xl mx-auto pt-16 pb-12 px-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl backdrop-blur-xl overflow-hidden shadow-2xl relative">

            {/* ĐỈNH ĐẦU: BANNER */}
            {userRole === "Organizer" || userRole === "Admin" ? (
              <div className="h-56 w-full relative group bg-slate-950">
                <img src={bannerPreview} alt="Banner" className="w-full h-full object-cover opacity-80" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-black/40"></div>
                <label className="absolute bottom-4 right-4 bg-black/60 hover:bg-orange-600 border border-slate-700 text-white text-xs px-3 py-2 rounded-xl cursor-pointer font-medium transition-all flex items-center gap-1.5 shadow-lg">
                  📷 Thay ảnh bìa BTC
                  <input type="file" accept="image/*" onChange={handleBannerChange} className="hidden" />
                </label>
                <span className="absolute top-4 left-4 bg-orange-500 text-white font-black text-[10px] tracking-widest px-2.5 py-1 rounded-md">ORGANIZER SPACE</span>
              </div>
            ) : (
              <div className="h-24 w-full bg-gradient-to-r from-orange-600 via-amber-500 to-yellow-500 relative">
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent"></div>
              </div>
            )}

            {/* THÂN PROFILE */}
            <div className="px-6 pb-8 relative">

              {/* AVATAR */}
              <div className="flex flex-col sm:flex-row sm:items-end gap-5 -mt-16 sm:-mt-14 mb-6 relative z-10">
                <div className="w-28 h-28 rounded-2xl border-4 border-slate-900 bg-slate-800 shadow-xl overflow-hidden relative group mx-auto sm:mx-0">
                  <img src={avatarPreview} alt="Avatar" className="w-full h-full object-cover" />
                  <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-bold cursor-pointer text-slate-200">
                    <span>Đổi ảnh</span>
                    <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
                  </label>
                </div>

                <div className="text-center sm:text-left pt-1">
                  <h2 className="text-2xl font-black text-white">{formData.fullName || "Thành viên FPT"}</h2>
                  <p className="text-xs text-slate-400 font-medium mt-0.5 uppercase tracking-wider text-orange-400">{userRole} Profile</p>
                </div>
              </div>

              {/* THÔNG TIN CHI TIẾT (FORM CHỈNH SỬA) */}
              <div className="bg-slate-950/40 border border-slate-800/60 p-6 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">

                {/* 1. Họ và Tên */}
                <div>
                  <label className="block text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1.5">Họ và Tên</label>
                  {editMode ? (
                    <input
                      type="text"
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                    />
                  ) : (
                    <span className="text-slate-200 font-semibold text-base block py-1">{formData.fullName || "Chưa cập nhật"}</span>
                  )}
                </div>

                {/* 2. Vai trò hệ thống */}
                <div>
                  <label className="block text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1.5">Vai trò hệ thống</label>
                  <span className="px-2.5 py-1 text-xs rounded-full font-bold uppercase w-fit block border bg-orange-500/10 text-orange-400 border-orange-500/20">
                    {userRole}
                  </span>
                </div>

                {/* 3. Đơn vị / Tên Ban Tổ Chức */}
                <div>
                  <label className="block text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1.5">
                    {userRole === "Organizer" ? "Tên tổ chức (Clb / Doanh nghiệp)" : "Đơn vị liên kết"}
                  </label>
                  {editMode && userRole === "Organizer" ? (
                    <input
                      type="text"
                      value={formData.organizationName}
                      onChange={(e) => setFormData({ ...formData, organizationName: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                    />
                  ) : (
                    <span className="text-slate-300 font-medium block py-1">
                      {userRole === "Organizer" ? (formData.organizationName || "FPT Event Club") : "Trường Đại học FPT (FPT University)"}
                    </span>
                  )}
                </div>

                {/* 4. Số điện thoại liên hệ */}
                <div>
                  <label className="block text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1.5">Số điện thoại liên hệ</label>
                  {editMode ? (
                    <input
                      type="text"
                      value={formData.contactPhone}
                      onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                    />
                  ) : (
                    <span className="text-slate-200 font-medium block py-1">{formData.contactPhone || "Chưa liên kết số điện thoại"}</span>
                  )}
                </div>

                {/* 5. FaceID Status */}
                <div className="md:col-span-2">
                  <label className="block text-slate-500 font-bold uppercase text-[10px] tracking-wider mb-1.5">
                    Xác thực khuôn mặt (Face ID)
                  </label>

                  {user?.hasFaceProfile || user?.isFaceRegistered ? (
                    <span className="text-emerald-400 font-medium flex items-center gap-1 py-1">
                      ✨ ✓ Đã liên kết sinh trắc học thành công
                    </span>
                  ) : (
                    <div className="flex items-center gap-3 py-1">
                      <span className="text-rose-400 font-medium flex items-center gap-1">
                        ❌ Chưa liên kết dữ liệu khuôn mặt
                      </span>

                      <button
                        onClick={() => setScreen("face-reg")}
                        className="bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30 text-[11px] font-black px-2.5 py-1 rounded-lg transition-all"
                      >
                        Liên kết ngay →
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* DIỆN MẠO CỦA HÀNG NÚT DƯỚI CÙNG */}
              <div className="mt-8 flex items-center justify-between border-t border-slate-800/80 pt-5">
                <button
                  onClick={() => { setScreen("landing"); setEditMode(false); }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-5 py-2.5 rounded-xl text-xs font-bold transition-all"
                >
                  ← Trang chủ
                </button>

                <div className="flex gap-3">
                  {editMode ? (
                    <>
                      <button
                        onClick={() => setEditMode(false)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all"
                      >
                        Hủy bỏ
                      </button>
                      <button
                        onClick={handleSaveProfileText}
                        className="bg-gradient-to-r from-emerald-600 to-teal-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg transition-all"
                      >
                        💾 Xác nhận Lưu
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setEditMode(true)}
                      className="bg-gradient-to-r from-orange-600 to-amber-500 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-lg transition-all"
                    >
                      ✏️ Chỉnh sửa hồ sơ
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}