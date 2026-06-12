// src/pages/OrganizerDashboard.jsx
import { useState, useEffect } from "react";
// Kết nối trực tiếp các hàm API từ file layer dịch vụ
import {
    getMyEvents,
    createEvent,
    getEventRegistrations,
    exportExcel,
    openCheckinSession,
    getEventReport
} from "../services/api";

export default function OrganizerDashboard({ onBackToHome }) {
    const [activeTab, setActiveTab] = useState("my-events"); // my-events | create-event | event-detail
    const [myEvents, setMyEvents] = useState([]);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [registrations, setRegistrations] = useState([]);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false); // Trạng thái loading chuyên nghiệp

    // Form tạo sự kiện mới (Khớp cấu trúc CreateEventRequest bên .NET)
    const [newEvent, setNewEvent] = useState({
        title: "",
        subtitle: "",
        description: "",
        location: "",
        maxCapacity: 100,
        startTime: "",
        endTime: "",
        category: "Sự kiện Công nghệ"
    });

    // 1. Tải danh sách sự kiện của BTC này
    useEffect(() => {
        if (activeTab === "my-events") {
            setLoading(true);
            getMyEvents()
                .then(res => {
                    if (res.success) {
                        setMyEvents(res.data || []);
                    } else {
                        alert("Không thể tải danh sách sự kiện của bạn.");
                    }
                })
                .catch(err => alert(err.message || "Đã xảy ra lỗi kết nối hệ thống."))
                .finally(() => setLoading(false));
        }
    }, [activeTab]);

    // 2. Xem chi tiết người đăng ký & báo cáo Analytics bằng Promise.all
    const handleViewEventDetail = async (event) => {
        // Tự động dò tìm ID chuẩn xác từ .NET Backend (id hoặc eventId hoặc Id)
        const eventId = event?.id ?? event?.eventId ?? event?.Id ?? event?._id;

        if (!eventId) {
            alert("❌ Lỗi: Không tìm thấy ID hợp lệ của sự kiện này để tải dữ liệu!");
            return;
        }

        setSelectedEvent(event);
        setActiveTab("event-detail");
        setLoading(true);

        try {
            // Gọi đồng thời cả 2 API để tối ưu tốc độ load trang
            const [regRes, reportRes] = await Promise.all([
                getEventRegistrations(eventId),
                getEventReport(eventId)
            ]);

            if (regRes.success) {
                setRegistrations(regRes.data || []);
            }

            if (reportRes.success) {
                setReport(reportRes.data);
            }
        } catch (error) {
            console.error("Lỗi lấy chi tiết sự kiện từ Server:", error);
            alert(error.message || "Không thể tải thông tin báo cáo chi tiết.");
        } finally {
            setLoading(false);
        }
    };

    // 3. Xử lý tạo Sự kiện mới (POST api/v1/events)
    const handleCreateEvent = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await createEvent(newEvent);
            if (res.success) {
                alert(`🎉 ${res.message || "Gửi yêu cầu tạo sự kiện thành công! Chờ Admin phê duyệt."}`);

                // Reset form sạch sẽ sau khi tạo thành công
                setNewEvent({
                    title: "", subtitle: "", description: "", location: "",
                    maxCapacity: 100, startTime: "", endTime: "", category: "Sự kiện Công nghệ"
                });

                // Quay về tab danh sách sự kiện
                setActiveTab("my-events");
            }
        } catch (error) {
            alert(error.message || "Tạo sự kiện thất bại, bồ vui lòng kiểm tra lại data.");
        } finally {
            setLoading(false);
        }
    };

    // 4. Kích hoạt Phiên điểm danh Camera AI (POST api/v1/checkin/session)
    const handleOpenCheckInSession = async (eventId) => {
        if (!eventId) {
            alert("❌ Không tìm thấy ID sự kiện để mở phiên check-in!");
            return;
        }
        try {
            const res = await openCheckinSession(eventId);
            if (res.success) {
                alert(`🎥 Mở Session Điểm danh cho Sự kiện #${eventId} thành công! Hệ thống camera AI đã sẵn sàng.`);
            }
        } catch (error) {
            alert(error.message || "Không thể kích hoạt phiên điểm danh AI.");
        }
    };

    // 5. Xuất danh sách sinh viên ra File Excel
    const handleExportExcel = async (eventId) => {
        if (!eventId) {
            alert("❌ Không tìm thấy ID sự kiện để xuất Excel!");
            return;
        }
        try {
            alert(`📥 Đang tiến hành tạo dữ liệu và tải xuống file Excel cho sự kiện #${eventId}...`);
            await exportExcel(eventId);
        } catch (error) {
            alert(error.message || "Lỗi khi xuất file Excel.");
        }
    };

    return (
        <div className="min-h-screen bg-[#030712] text-slate-100 font-sans p-6">

            {/* Header Dashboard */}
            <header className="flex justify-between items-center mb-10 pb-4 border-b border-slate-800">
                <div>
                    <h1 className="text-2xl font-black bg-gradient-to-r from-orange-500 to-amber-400 bg-clip-text text-transparent">
                        WORKSPACE BAN TỔ CHỨC
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">Quản lý vòng đời sự kiện & Giám sát check-in AI</p>
                </div>
                <button onClick={onBackToHome} className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-xl text-sm font-semibold transition-all">
                    ← Về Trang Chủ
                </button>
            </header>

            {/* Tabs Điều hướng Nội bộ */}
            <div className="flex gap-2 mb-8 bg-slate-900/60 p-1.5 rounded-xl w-fit border border-slate-800">
                <button onClick={() => setActiveTab("my-events")} className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "my-events" ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20" : "text-slate-400 hover:text-slate-200"}`}>
                    📊 Sự kiện của tôi
                </button>
                <button onClick={() => setActiveTab("create-event")} className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === "create-event" ? "bg-orange-500 text-white shadow-lg shadow-orange-500/20" : "text-slate-400 hover:text-slate-200"}`}>
                    ➕ Tạo sự kiện mới
                </button>
            </div>

            {/* Hiệu ứng Loading xoay xoay */}
            {loading && (
                <div className="flex items-center gap-3 text-orange-400 font-medium mb-6 text-sm animate-pulse">
                    <span className="w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full animate-spin"></span>
                    Đang đồng bộ dữ liệu với .NET Backend...
                </div>
            )}

            {/* ── TÁB 1: DANH SÁCH SỰ KIỆN CỦA TÔI ── */}
            {activeTab === "my-events" && (
                <>
                    {myEvents.length === 0 && !loading ? (
                        <div className="text-slate-500 text-sm py-10 text-center border border-dashed border-slate-800 rounded-2xl">
                            Bạn chưa tổ chức sự kiện nào hoặc đang chờ Admin phê duyệt.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {myEvents.map((ev, index) => {
                                // Giải quyết triệt để phần định danh ID và tính toán phần trăm
                                const evId = ev.id ?? ev.eventId ?? ev.Id ?? ev._id ?? `event-key-${index}`;
                                const currentReg = ev.currentRegistered ?? ev.registeredCount ?? ev.totalRegistered ?? 0;
                                const maxCap = ev.maxCapacity ?? ev.capacity ?? 100;
                                const percent = Math.min(100, Math.round((currentReg / maxCap) * 100)) || 0;

                                const isEnded = ev.endTime ? new Date() > new Date(ev.endTime) : false;

                                return (
                                    <div key={evId} className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-6 hover:border-orange-500/30 transition-all flex flex-col justify-between backdrop-blur-md">
                                        <div>
                                            <div className="flex flex-col gap-2 mb-3">
                                                <div className="flex justify-between items-start">
                                                    <span className="text-xs font-mono px-2.5 py-1 bg-orange-500/10 text-orange-400 rounded-md border border-orange-500/20 font-bold">ID: #{evId}</span>
                                                    <span className="text-xs text-slate-400 font-medium">📍 {ev.location}</span>
                                                </div>

                                                {/* 🌟 NHÃN TRẠNG THÁI SỰ KIỆN ĐỘNG */}
                                                <div>
                                                    {isEnded ? (
                                                        <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 bg-slate-800 text-slate-400 border border-slate-700 rounded">
                                                            🏁 Đã kết thúc
                                                        </span>
                                                    ) : ev.status === "Approved" ? (
                                                        <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
                                                            ✓ Đã phê duyệt
                                                        </span>
                                                    ) : ev.status === "Rejected" ? (
                                                        <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded">
                                                            ✕ Bị từ chối
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded">
                                                            ⏳ Chờ duyệt
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <h3 className="text-xl font-bold text-white mb-2">{ev.title}</h3>
                                            <p className="text-sm text-slate-400 mb-4">📅 Khởi chạy: {ev.startTime ? new Date(ev.startTime).toLocaleString("vi-VN") : "Chưa xác định"}</p>

                                            {/* Thanh tiến độ lấp đầy slot */}
                                            <div className="mb-6">
                                                <div className="flex justify-between text-xs mb-1.5">
                                                    <span className="text-slate-400 font-medium">Tỷ lệ lấp đầy ({percent}%)</span>
                                                    <span className="text-orange-400 font-bold">{currentReg}/{maxCap} Sinh viên</span>
                                                </div>
                                                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                                    <div className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-500" style={{ width: `${percent}%` }} />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex gap-2 border-t border-slate-800/60 pt-4">
                                            <button onClick={() => handleViewEventDetail(ev)} className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 rounded-xl text-xs font-bold transition-all">
                                                🔍 Xem Chi Tiết & Report
                                            </button>

                                            {/* 🌟 ĐIỀU KIỆN BAO QUÁT VÒNG ĐỜI NÚT BẤM */}
                                            {isEnded ? (
                                                <button
                                                    disabled
                                                    className="bg-slate-950 text-slate-600 border border-slate-900 px-3 py-2 rounded-xl text-xs font-bold opacity-40 cursor-not-allowed flex items-center gap-1"
                                                    title="Sự kiện đã kết thúc thời gian tổ chức"
                                                >
                                                    🏁 Đã đóng AI
                                                </button>
                                            ) : ev.status === "Approved" ? (
                                                <button
                                                    onClick={() => handleOpenCheckInSession(evId)}
                                                    className="bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/30 text-emerald-400 hover:text-white px-3 py-2 rounded-xl text-xs font-bold transition-all"
                                                >
                                                    🎥 Mở Check-in AI
                                                </button>
                                            ) : (
                                                <button
                                                    disabled
                                                    className="bg-slate-800/40 text-slate-500 border border-slate-700/50 px-3 py-2 rounded-xl text-xs font-bold opacity-50 cursor-not-allowed flex items-center gap-1"
                                                    title="Sự kiện này đang chờ Admin phê duyệt, chưa thể kích hoạt camera AI"
                                                >
                                                    🔒 Chờ duyệt AI
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* ── TÁB 2: FORM TẠO SỰ KIỆN MỚI ── */}
            {activeTab === "create-event" && (
                <form onSubmit={handleCreateEvent} className="bg-slate-900/30 border border-slate-800 rounded-2xl p-8 max-w-3xl backdrop-blur-md">
                    <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">✍️ Khởi tạo thông tin sự kiện</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Tên sự kiện *</label>
                            <input type="text" required value={newEvent.title} onChange={e => setNewEvent({ ...newEvent, title: e.target.value })} className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500 text-white transition-all" placeholder="Ví dụ: Hội nghị Nghiên cứu khoa học SV" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Địa điểm tổ chức *</label>
                            <input type="text" required value={newEvent.location} onChange={e => setNewEvent({ ...newEvent, location: e.target.value })} className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500 text-white transition-all" placeholder="Hội trường Alpha / Phòng 102" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Số lượng tối đa (Capacity) *</label>
                            <input type="number" required value={newEvent.maxCapacity} onChange={e => setNewEvent({ ...newEvent, maxCapacity: parseInt(e.target.value) || 0 })} className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500 text-white transition-all" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Thời gian bắt đầu *</label>
                            <input type="datetime-local" required value={newEvent.startTime} onChange={e => setNewEvent({ ...newEvent, startTime: e.target.value })} className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500 text-white transition-all" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Thời gian kết thúc *</label>
                            <input type="datetime-local" required value={newEvent.endTime} onChange={e => setNewEvent({ ...newEvent, endTime: e.target.value })} className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-orange-500 text-white transition-all" />
                        </div>
                    </div>
                    <button type="submit" disabled={loading} className="bg-orange-500 hover:bg-orange-600 disabled:bg-slate-700 text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-orange-500/20 transition-all">
                        {loading ? "Đang gửi..." : "🚀 Gửi đề xuất tạo sự kiện"}
                    </button>
                </form>
            )}

            {/* ── TAB 3: CHI TIẾT SỰ KIỆN & BÁO CÁO REALTIME ── */}
            {activeTab === "event-detail" && selectedEvent && (() => {
                // Phóng thủ và bóc tách ID của sự kiện được chọn
                const selectedId = selectedEvent.id ?? selectedEvent.eventId ?? selectedEvent.Id ?? selectedEvent._id;

                return (
                    <div>
                        {/* Nút quay lại danh sách */}
                        <button onClick={() => setActiveTab("my-events")} className="text-xs font-bold text-slate-400 hover:text-orange-400 mb-6 flex items-center gap-1 transition-all">
                            ← Quay lại danh sách sự kiện
                        </button>

                        <div className="bg-slate-900/20 border border-slate-800/80 rounded-2xl p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 backdrop-blur-md">
                            <div>
                                <span className="text-xs font-bold bg-orange-500/10 text-orange-400 px-2 py-1 rounded border border-orange-500/20 font-mono">ID EVENT: #{selectedId}</span>
                                <h2 className="text-2xl font-black text-white mt-2">{selectedEvent.title}</h2>
                                <p className="text-sm text-slate-400 mt-1">📍 Vị trí: {selectedEvent.location} | 👥 Giới hạn: {selectedEvent.maxCapacity ?? selectedEvent.capacity} chỗ</p>
                            </div>
                            <button onClick={() => handleExportExcel(selectedId)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2">
                                📥 Xuất File Excel Đăng Ký
                            </button>
                        </div>

                        {/* Khối Widget báo cáo Analytics */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                            <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
                                <div className="text-slate-400 text-xs font-bold uppercase mb-1">Tỉ lệ tham gia thực tế</div>
                                <div className="text-2xl font-black text-orange-400">{report?.attendanceRate ?? report?.participationRate ?? "0%"}</div>
                            </div>
                            <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
                                <div className="text-slate-400 text-xs font-bold uppercase mb-1">Feedback hài lòng</div>
                                <div className="text-2xl font-black text-blue-400">{report?.positiveFeedbackRate ?? report?.satisfactionRate ?? "Chưa có"}</div>
                            </div>
                            <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
                                <div className="text-slate-400 text-xs font-bold uppercase mb-1">Check-in Face ID AI</div>
                                <div className="text-2xl font-black text-emerald-400">{report?.totalScannedByAI ?? report?.aiCheckInCount ?? 0} <span className="text-xs text-slate-500 font-normal">lượt</span></div>
                            </div>
                            <div className="bg-slate-900/50 border border-slate-800 p-5 rounded-xl">
                                <div className="text-slate-400 text-xs font-bold uppercase mb-1">Điểm danh Thủ công</div>
                                <div className="text-2xl font-black text-amber-400">{report?.totalManualCheckedIn ?? report?.manualCheckInCount ?? 0} <span className="text-xs text-slate-500 font-normal">lượt</span></div>
                            </div>
                        </div>

                        {/* Bảng danh sách Đăng ký */}
                        <div className="bg-slate-900/30 border border-slate-800 rounded-2xl overflow-hidden backdrop-blur-md">
                            <div className="px-6 py-4 border-b border-slate-800 bg-slate-900/60 font-bold text-sm text-white">
                                📋 Danh sách sinh viên đã đăng ký tham gia ({registrations.length})
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm text-slate-300">
                                    <thead className="bg-slate-950/40 text-xs uppercase font-bold text-slate-400 border-b border-slate-800/50">
                                        <tr>
                                            <th className="px-6 py-3">Mã Sinh Viên</th>
                                            <th className="px-6 py-3">Họ và Tên</th>
                                            <th className="px-6 py-3">Ngày Đăng Ký</th>
                                            <th className="px-6 py-3">Trạng Thái Điểm Danh</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/40">
                                        {registrations.length === 0 ? (
                                            <tr>
                                                <td colSpan="4" className="text-center py-6 text-slate-500 text-xs">Chưa có sinh viên nào đăng ký sự kiện này.</td>
                                            </tr>
                                        ) : (
                                            registrations.map((reg, idx) => {
                                                // Sửa lỗi key và bóc tách dữ liệu Sinh viên phòng thủ
                                                const regId = reg.id ?? reg.registrationId ?? reg.Id ?? reg._id ?? `reg-key-${idx}`;
                                                return (
                                                    <tr key={regId} className="hover:bg-slate-800/20 transition-all">
                                                        <td className="px-6 py-3.5 font-mono text-orange-400 font-semibold">{reg.studentId ?? reg.studentCode}</td>
                                                        <td className="px-6 py-3.5 text-white font-medium">{reg.studentName ?? reg.fullName}</td>
                                                        <td className="px-6 py-3.5 text-slate-400">
                                                            {reg.registeredAt ? new Date(reg.registeredAt).toLocaleDateString("vi-VN") : "---"}
                                                        </td>
                                                        <td className="px-6 py-3.5">
                                                            {reg.isCheckedIn || reg.status === "CheckedIn" ? (
                                                                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">✓ ĐÃ CHECK-IN</span>
                                                            ) : (
                                                                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-500 border border-slate-700/50 font-bold">VẮNG</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            })()}

        </div>
    );
}