import { useState, useEffect } from "react";
import {
    UserPlus, Ban, User, Edit3,
    LayoutDashboard,
    CheckSquare,
    Users,
    UserX,
    ShieldAlert,
    Check,
    X,
    UserCheck,
    Power,
    LogOut,
    TrendingUp,
    Calendar,
    Layers
} from "lucide-react";
import axios from "axios";

export default function AdminDashboard({ onLogout }) {
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("dashboard");
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    const [newUser, setNewUser] = useState({
        email: "",
        password: "",
        fullName: "",
        role: 0,
        studentCode: "",
        className: "",
        major: "",
        campus: 0,
        organizationName: "",
        contactPhone: ""
    });

    // --- STATE MỚI ---
    const [searchTerm, setSearchTerm] = useState("");
    const [roleFilter, setRoleFilter] = useState("all"); // "all", "1", "2", "0"
    const [myUserId, setMyUserId] = useState(null); // Để lưu ID của Admin đang login

    // API State Data
    const [systemStats, setSystemStats] = useState(null);
    const [pendingEvents, setPendingEvents] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [reviewNote, setReviewNote] = useState({});

    // Cấu hình Header Token từ LocalStorage
    const getAuthHeader = () => {
        const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
        if (token) {
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                setMyUserId(parseInt(payload.userId)); // userId claim trong token
            } catch (e) { console.error("Lỗi parse token"); }
        }
    }, []);

    // --- LOGIC FILTER ---
    const filteredAccounts = accounts.filter(user => {
        const matchSearch = user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.email.toLowerCase().includes(searchTerm.toLowerCase());
        const matchRole = roleFilter === "all" || user.role.toString() === roleFilter;
        return matchSearch && matchRole;
    });

    useEffect(() => {
        fetchTabFolderData();
    }, [activeTab]);

    const fetchTabFolderData = () => {
        if (activeTab === "dashboard") fetchSystemDashboard();
        if (activeTab === "review") fetchPendingEvents();
        if (activeTab === "accounts") fetchAccounts();
    };

    const showToast = (text, type = "success") => {
        setMessage({ text, type });
        setTimeout(() => setMessage({ text: "", type: "" }), 4000);
    };

    // ══════════════════════════════════════════════════════════════════════════════
    //  API CALLS (ỨNG VỚI CONTROLLER CỦA BỒ)
    // ══════════════════════════════════════════════════════════════════════════════

    // 1. Lấy dữ liệu Tổng quan hệ thống
    const fetchSystemDashboard = async () => {
        setLoading(true);
        try {
            const res = await axios.get("https://localhost:64795/api/v1/analytics/system-dashboard?page=1&size=10", getAuthHeader());
            setSystemStats(res.data?.data || res.data);
        } catch (err) {
            showToast("Không thể tải số liệu thống kê hệ thống", "error");
        } finally {
            setLoading(false);
        }
    };

    // 2. Lấy danh sách sự kiện đang chờ duyệt (Pending)
    const fetchPendingEvents = async () => {
        setLoading(true);
        try {
            // Gọi EventController: status = 1 ứng với trạng thái Pending trong Enum C#
            const res = await axios.get("https://localhost:64795/api/v1/events/my-events?page=1&size=50&status=1", getAuthHeader());
            setPendingEvents(res.data?.data?.items || res.data?.items || []);
        } catch (err) {
            showToast("Không thể lấy danh sách sự kiện chờ duyệt", "error");
        } finally {
            setLoading(false);
        }
    };

    // 3. Lấy danh sách tài khoản người dùng
    const fetchAccounts = async () => {
        setLoading(true);
        try {
            const res = await axios.get("https://localhost:64795/api/v1/admin/accounts?page=1&size=50", getAuthHeader());
            setAccounts(res.data?.data?.items || res.data?.items || res.data || []);
        } catch (err) {
            showToast("Không thể tải danh sách tài khoản", "error");
        } finally {
            setLoading(false);
        }
    };

    // 4. Xử lý Phê duyệt / Từ chối sự kiện (ReviewEvent)
    const handleReviewEvent = async (eventId, isApprove) => {
        const note = reviewNote[eventId] || (isApprove ? "Sự kiện hợp lệ" : "Từ chối do thiếu thông tin");
        try {
            // Gửi request body khớp với ReviewEventRequest của bồ
            await axios.put(`https://localhost:64795/api/v1/events/${eventId}/review`, {
                status: isApprove ? 2 : 3, // 2: Approved, 3: Rejected trong Enum C# của bồ
                reason: note
            }, getAuthHeader());

            showToast(isApprove ? "Đã phê duyệt sự kiện thành công!" : "Đã từ chối sự kiện.");
            fetchPendingEvents();
        } catch (err) {
            showToast("Thao tác duyệt sự kiện thất bại", "error");
        }
    };

    // 5. Khóa/Mở khóa tài khoản (ToggleActive)
    const handleToggleActive = async (userId, currentActive) => {
        try {
            await axios.patch(`https://localhost:64795/api/v1/admin/accounts/${userId}/active?isActive=${!currentActive}`, {}, getAuthHeader());
            showToast("Cập nhật trạng thái tài khoản thành công!");
            fetchAccounts();
        } catch (err) {
            showToast("Thao tác tài khoản thất bại", "error");
        }
    };

    // 6. Cấp quyền Ban tổ chức (AssignOrganizer)
    const handleAssignOrganizer = async (userId) => {
        const orgName = prompt("Nhập tên Tổ chức / Câu lạc bộ:");
        const phone = prompt("Nhập số điện thoại liên hệ:");
        if (!orgName || !phone) return;

        try {
            await axios.put(`https://localhost:64795/api/v1/admin/accounts/${userId}/assign-organizer`, {
                organizationName: orgName,
                contactPhone: phone
            }, getAuthHeader());
            showToast("Đã cấp quyền Ban tổ chức thành công!");
            fetchAccounts();
        } catch (err) {
            showToast("Cấp quyền thất bại", "error");
        }
    };

    // 7. Thu hồi quyền Ban tổ chức (RevokeOrganizer)
    const handleRevokeOrganizer = async (userId) => {
        if (!confirm("Bạn có chắc chắn muốn hạ quyền Ban tổ chức của tài khoản này?")) return;
        try {
            await axios.put(`https://localhost:64795/api/v1/admin/accounts/${userId}/revoke-organizer`, {}, getAuthHeader());
            showToast("Đã thu hồi quyền Ban tổ chức.");
            fetchAccounts();
        } catch (err) {
            showToast("Thu hồi quyền thất bại", "error");
        }
    };

    // 8. Tạo tài khoản mới (Admin)
    const handleCreateAccount = async (e) => {
        e.preventDefault();

        // --- BƯỚC VALIDATE ---
        if (!newUser.email || !newUser.password || !newUser.fullName) {
            alert("Vui lòng điền đầy đủ thông tin!");
            return;
        }

        if (newUser.password.length < 6) {
            alert("Mật khẩu phải có ít nhất 6 ký tự!");
            return;
        }
        // ---------------------

        try {
            console.log("Đang gửi...", newUser);
            // Gửi request
            const response = await axios.post("https://localhost:64795/api/v1/admin/accounts", newUser, getAuthHeader());

            console.log("Kết quả từ server:", response.data); // Kiểm tra server trả về gì

            alert("Tạo tài khoản thành công!");

            // GỌI LẠI ĐỂ TẢI LẠI DỮ LIỆU
            await fetchAccounts();

            // Đóng modal
            setIsCreateModalOpen(false);
        } catch (err) {
            console.error("Lỗi:", err.response?.data);
            alert("Tạo thất bại: " + (err.response?.data?.message || "Lỗi server"));
        }
    };

    // 9. Blacklist Student
    const handleBlacklist = async (userId) => {
        const reason = prompt("Lý do đưa vào danh sách đen:");
        if (!reason) return;
        try {
            await axios.post(`https://localhost:64795/api/v1/admin/students/${userId}/blacklist`,
                { reason }, getAuthHeader());
            showToast("Đã đưa vào blacklist!");
            fetchAccounts();
        } catch (err) { showToast("Blacklist thất bại", "error"); }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setNewUser(prev => ({
            ...prev,
            [name]: name === "role" || name === "campus" ? Number(value) : value
        }));
    };

    return (
        <div className="flex h-screen bg-[#090d16] text-slate-100 font-sans overflow-hidden">

            {/* SIDEBAR ĐIỀU HƯỚNG CHUYÊN NGHIỆP */}
            <aside className="w-64 bg-[#0d1527] border-r border-slate-800 flex flex-col justify-between">
                <div>
                    <div className="p-6 border-b border-slate-800">
                        <h1 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400 tracking-wider">
                            FPT HUB ADMIN
                        </h1>
                        <p className="text-[10px] text-slate-500 font-mono mt-1">// QUẢN TRỊ HỆ THỐNG CAO CẤP</p>
                    </div>

                    <nav className="p-4 space-y-1">
                        <button
                            onClick={() => setActiveTab("dashboard")}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === "dashboard" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"}`}
                        >
                            <LayoutDashboard size={18} /> Tổng quan Hệ thống
                        </button>

                        <button
                            onClick={() => setActiveTab("review")}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === "review" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"}`}
                        >
                            <CheckSquare size={18} /> Phê duyệt Sự kiện
                            {pendingEvents.length > 0 && (
                                <span className="ml-auto bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                                    {pendingEvents.length}
                                </span>
                            )}
                        </button>

                        <button
                            onClick={() => setActiveTab("accounts")}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === "accounts" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20" : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"}`}
                        >
                            <Users size={18} /> Quản lý Tài khoản
                        </button>
                    </nav>
                </div>

                {/* NÚT ĐĂNG XUẤT */}
                <div className="p-4 border-t border-slate-800">
                    <button
                        onClick={onLogout}
                        className="w-full flex items-center justify-center gap-2 bg-slate-800/60 hover:bg-rose-950/40 border border-slate-700/60 hover:border-rose-900/50 text-slate-400 hover:text-rose-400 py-2.5 rounded-xl text-xs font-bold transition-all"
                    >
                        <LogOut size={14} /> Đăng xuất quản trị
                    </button>
                </div>
            </aside>

            {/* KHU VỰC NỘI DUNG CHÍNH (MAIN CONTENT) */}
            <main className="flex-1 flex flex-col overflow-y-auto bg-[#090d16]">

                {/* TOAST NOTIFICATION */}
                {message.text && (
                    <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold border shadow-2xl animate-bounce ${message.type === "error" ? "bg-rose-950 border-rose-500 text-rose-400" : "bg-emerald-950 border-emerald-500 text-emerald-400"}`}>
                        <ShieldAlert size={14} /> {message.text}
                    </div>
                )}

                <header className="p-6 bg-[#0d1527]/40 border-b border-slate-800/60 flex justify-between items-center backdrop-blur-md sticky top-0 z-10">
                    <div>
                        <h2 className="text-lg font-bold capitalize"> Phân khu {activeTab}</h2>
                        <p className="text-xs text-slate-400">Hệ thống xử lý thời gian thực</p>
                    </div>
                    {loading && <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>}
                </header>

                <div className="p-6 max-w-7xl w-full mx-auto space-y-6">

                    {/* ════════════════ TAB 1: TỔNG QUAN HỆ THỐNG ════════════════ */}
                    {activeTab === "dashboard" && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                <div className="bg-[#0d1527] border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Tổng thành viên</p>
                                        <h3 className="text-3xl font-black mt-2 text-indigo-400">{systemStats?.totalUsers || 0}</h3>
                                    </div>
                                    <div className="p-3 bg-indigo-600/10 rounded-xl text-indigo-400"><Users size={24} /></div>
                                </div>
                                <div className="bg-[#0d1527] border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Sự kiện toàn Hub</p>
                                        <h3 className="text-3xl font-black mt-2 text-cyan-400">{systemStats?.totalEvents || 0}</h3>
                                    </div>
                                    <div className="p-3 bg-cyan-600/10 rounded-xl text-cyan-400"><Calendar size={24} /></div>
                                </div>
                                <div className="bg-[#0d1527] border border-slate-800 p-5 rounded-2xl flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Lượt check-in thành công</p>
                                        <h3 className="text-3xl font-black mt-2 text-emerald-400">{systemStats?.totalCheckins || 0}</h3>
                                    </div>
                                    <div className="p-3 bg-emerald-600/10 rounded-xl text-emerald-400"><TrendingUp size={24} /></div>
                                </div>
                            </div>

                            {/* Bảng báo cáo chi tiết thêm nếu có */}
                            <div className="bg-[#0d1527] border border-slate-800 rounded-2xl p-6">
                                <h4 className="text-sm font-bold flex items-center gap-2 mb-4"><Layers size={16} /> Logs Nhật Ký Gần Đây</h4>
                                <div className="text-xs text-slate-500 font-mono text-center py-8">
                                    Dữ liệu phân tích nâng cao của hệ thống.
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ════════════════ TAB 2: PHÊ DUYỆT SỰ KIỆN ════════════════ */}
                    {activeTab === "review" && (
                        <div className="bg-[#0d1527] border border-slate-800 rounded-2xl overflow-hidden">
                            <div className="p-5 border-b border-slate-800 flex justify-between items-center">
                                <h3 className="text-sm font-bold">Danh sách sự kiện đang gửi yêu cầu xét duyệt</h3>
                                <span className="text-xs px-2.5 py-1 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">Pending Status</span>
                            </div>

                            {pendingEvents.length === 0 ? (
                                <div className="text-center py-12 text-slate-500 text-sm">
                                    🎉 Tuyệt vời! Không có sự kiện nào đang tồn đọng chờ duyệt.
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-800">
                                    {pendingEvents.map((ev) => (
                                        <div key={ev.id} className="p-5 flex flex-col md:flex-row justify-between gap-4 items-start md:items-center hover:bg-slate-800/20 transition-all">
                                            <div className="space-y-1">
                                                <span className="text-[10px] bg-indigo-600/20 text-indigo-400 px-2 py-0.5 rounded font-bold font-mono">ID: {ev.id}</span>
                                                <h4 className="text-sm font-bold text-slate-200">{ev.title}</h4>
                                                <p className="text-xs text-slate-400 line-clamp-1">{ev.description}</p>
                                                <div className="text-[11px] text-slate-500 flex gap-4 pt-1">
                                                    <span>📍 Cơ sở: {ev.campus || "Tất cả"}</span>
                                                    <span>👥 Giới hạn: {ev.maxCapacity || 0} người</span>
                                                </div>
                                            </div>

                                            {/* KHU VỰC ĐIỀN LÝ DO PHÊ DUYỆT / TỪ CHỐI */}
                                            <div className="flex items-center gap-2 w-full md:w-auto">
                                                <input
                                                    type="text"
                                                    placeholder="Lý do duyệt/từ chối..."
                                                    className="bg-slate-900 border border-slate-800 text-xs px-3 py-2 rounded-xl text-slate-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500 w-full md:w-48"
                                                    value={reviewNote[ev.id] || ""}
                                                    onChange={(e) => setReviewNote({ ...reviewNote, [ev.id]: e.target.value })}
                                                />
                                                <button
                                                    onClick={() => handleReviewEvent(ev.id, true)}
                                                    className="p-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-xl border border-emerald-500/30 transition-all"
                                                    title="Phê duyệt sự kiện"
                                                >
                                                    <Check size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleReviewEvent(ev.id, false)}
                                                    className="p-2 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl border border-rose-500/30 transition-all"
                                                    title="Từ chối sự kiện"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ════════════════ TAB 3: QUẢN LÝ TÀI KHOẢN (CẬP NHẬT) ════════════════ */}
                    {activeTab === "accounts" && (
                        <div className="space-y-4">
                            {/* THANH CÔNG CỤ (SEARCH + FILTER + ADD) */}
                            <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-[#0d1527] p-4 rounded-2xl border border-slate-800">
                                <div className="flex gap-2 w-full md:w-auto">
                                    <input
                                        type="text"
                                        placeholder="Tìm theo tên hoặc email..."
                                        className="bg-slate-900 border border-slate-700 text-xs px-4 py-2.5 rounded-xl text-slate-300 w-full md:w-64 focus:outline-none focus:border-indigo-500"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                    <select
                                        className="bg-slate-900 border border-slate-700 text-xs px-3 py-2.5 rounded-xl text-slate-300 focus:outline-none"
                                        value={roleFilter}
                                        onChange={(e) => setRoleFilter(e.target.value)}
                                    >
                                        <option value="all">Tất cả quyền</option>
                                        <option value="2">Admin</option>
                                        <option value="1">Organizer</option>
                                        <option value="0">Student</option>
                                    </select>
                                </div>
                                <button
                                    onClick={() => setIsCreateModalOpen(true)}
                                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all w-full md:w-auto justify-center"
                                >
                                    <UserPlus size={14} /> Tạo tài khoản
                                </button>
                            </div>

                            {isCreateModalOpen && (
                                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                                    <div className="bg-[#0d1527] border border-slate-700 p-6 rounded-2xl w-full max-w-sm">
                                        <h3 className="font-bold mb-4">Tạo tài khoản mới</h3>

                                        {/* 1. Đổi div thành form và dùng onSubmit */}
                                        <form onSubmit={handleCreateAccount} className="space-y-3">
                                            {/* Các trường cơ bản */}
                                            <input name="email" value={newUser.email} onChange={handleInputChange} placeholder="Email" className="..." required />
                                            <input name="password" type="password" value={newUser.password} onChange={handleInputChange} placeholder="Mật khẩu" autoComplete="new-password" className="..." required />
                                            <input name="fullName" value={newUser.fullName} onChange={handleInputChange} placeholder="Họ tên" className="..." />

                                            {/* Các trường mở rộng */}
                                            <input name="studentCode" value={newUser.studentCode} onChange={handleInputChange} placeholder="Mã số sinh viên" className="..." />
                                            <input name="className" value={newUser.className} onChange={handleInputChange} placeholder="Tên lớp" className="..." />
                                            <input name="major" value={newUser.major} onChange={handleInputChange} placeholder="Chuyên ngành" className="..." />
                                            <input name="contactPhone" value={newUser.contactPhone} onChange={handleInputChange} placeholder="Số điện thoại" className="..." />

                                            <select name="role" value={newUser.role} onChange={handleInputChange} className="...">
                                                <option value={1}>Organizer</option>
                                                <option value={0}>Student</option>
                                            </select>

                                            <div className="flex gap-2 mt-6">
                                                {/* 2. Nút Hủy phải có type="button" để không làm submit form */}
                                                <button
                                                    type="button"
                                                    onClick={() => setIsCreateModalOpen(false)}
                                                    className="flex-1 py-2 bg-slate-800 rounded"
                                                >
                                                    Hủy
                                                </button>

                                                {/* 3. Nút Tạo ngay là type="submit" */}
                                                <button
                                                    type="submit"
                                                    className="flex-1 py-2 bg-indigo-600 rounded"
                                                >
                                                    Tạo ngay
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            )}

                            {/* BẢNG DỮ LIỆU */}
                            <div className="bg-[#0d1527] border border-slate-800 rounded-2xl overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs text-slate-400">
                                        <thead className="bg-slate-900/60 uppercase text-[10px] font-bold tracking-wider text-slate-500 border-b border-slate-800">
                                            <tr>
                                                <th className="p-4">Họ tên / Email</th>
                                                <th className="p-4">Quyền hạn</th>
                                                <th className="p-4">Trạng thái</th>
                                                <th className="p-4 text-right">Điều khiển</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-800">
                                            {filteredAccounts.map((user) => (
                                                <tr key={user.userId} className="hover:bg-slate-800/20 transition-all">
                                                    <td className="p-4">
                                                        <div className="font-bold text-slate-200">{user.fullName}</div>
                                                        <div className="text-[11px] text-slate-500 font-mono">{user.email}</div>
                                                    </td>
                                                    <td className="p-4">
                                                        <span className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${user.role === 2 ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" : user.role === 1 ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20" : "bg-slate-800 text-slate-400"}`}>
                                                            {user.role === 2 ? "Admin" : user.role === 1 ? "Organizer" : "Student"}
                                                        </span>
                                                    </td>
                                                    <td className="p-4">
                                                        <span className={`flex items-center gap-1.5 font-semibold ${user.isActive ? "text-emerald-400" : "text-rose-400"}`}>
                                                            <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? "bg-emerald-400" : "bg-rose-400"}`} />
                                                            {user.isActive ? "Hoạt động" : "Bị Khóa"}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-right space-x-2">
                                                        {/* Nút Khóa / Mở */}
                                                        <button
                                                            onClick={() => handleToggleActive(user.userId, user.isActive)}
                                                            className={`p-1.5 rounded-lg border transition-all ${user.isActive ? "bg-rose-950/40 hover:bg-rose-600 border-rose-900/50 text-rose-400 hover:text-white" : "bg-emerald-950/40 hover:bg-emerald-600 border-emerald-900/50 text-emerald-400 hover:text-white"}`}
                                                            title={user.isActive ? "Khóa tài khoản" : "Kích hoạt lại"}
                                                        >
                                                            <Power size={13} />
                                                        </button>

                                                        {/* Nút Blacklist (Chỉ hiển thị với Student/Organizer) */}
                                                        {user.role !== 2 && (
                                                            <button
                                                                onClick={() => handleBlacklist(user.userId)}
                                                                className="p-1.5 bg-slate-800 hover:bg-amber-950/40 border border-slate-700 hover:border-amber-900 text-slate-400 hover:text-amber-400 rounded-lg transition-all"
                                                                title="Đưa vào Blacklist"
                                                            >
                                                                <Ban size={13} />
                                                            </button>
                                                        )}

                                                        {/* Nút Cấp/Hạ quyền BTC */}
                                                        {user.role !== 2 && (
                                                            user.role === 1 ? (
                                                                <button
                                                                    onClick={() => handleRevokeOrganizer(user.userId)}
                                                                    className="px-2 py-1.5 bg-slate-800 hover:bg-rose-950/40 border border-slate-700 hover:border-rose-900 text-slate-400 hover:text-rose-400 rounded-lg font-bold text-[10px] transition-all"
                                                                >
                                                                    Hạ quyền
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    onClick={() => handleAssignOrganizer(user.userId)}
                                                                    className="px-2 py-1.5 bg-indigo-600/20 hover:bg-indigo-600 border border-indigo-500/30 text-indigo-400 hover:text-white rounded-lg font-bold text-[10px] transition-all"
                                                                >
                                                                    Cấp quyền BTC
                                                                </button>
                                                            )
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}