import { useState, useEffect } from "react";

export default function EventDetail({ eventId, token, userRole, onBack }) {
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isRegistered, setIsRegistered] = useState(false); // Trạng thái sinh viên đã đăng ký tham gia chưa
    const [submitting, setSubmitting] = useState(false);

    // Lấy Token và Role đang hoạt động
    const activeToken = token || localStorage.getItem("token") || localStorage.getItem("accessToken") || "";
    const activeRole = userRole || localStorage.getItem("userRole") || "Guest";

    // 1. TỰ ĐỘNG GỌI API THẬT KHI MỞ TRANG HOẶC LOAD LẠI TRANG (F5)
    useEffect(() => {
        const fetchRealData = async () => {
            setLoading(true);
            try {
                // ──────────────────────────────────────────────────────────────
                // BƯỚC A: Gọi API lấy chi tiết sự kiện thật từ EventController
                // ──────────────────────────────────────────────────────────────
                console.log(`📡 Đang lấy chi tiết sự kiện ID: ${eventId} từ Backend...`);
                const eventRes = await fetch(`https://localhost:64795/api/v1/events/${eventId}`, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": activeToken ? `Bearer ${activeToken}` : ""
                    }
                });

                if (eventRes.ok) {
                    const result = await eventRes.json();
                    // Vì Backend bọc qua lớp ApiResponse nên dữ liệu thật nằm trong '.data'
                    const realEvent = result.data || result;
                    setEvent(realEvent);

                    // Nếu Backend có trả kèm luôn flag check đăng ký trong chi tiết event
                    if (realEvent.isRegistered || realEvent.hasRegistered) {
                        setIsRegistered(true);
                    }
                } else {
                    console.error("❌ Lỗi lấy chi tiết sự kiện từ máy chủ.");
                }

                // ──────────────────────────────────────────────────────────────
                // BƯỚC B: Nếu là Sinh viên, gọi thêm lịch sử để check xem đã đăng ký chưa (Fix lỗi F5)
                // ──────────────────────────────────────────────────────────────
                if (activeRole === "Student" && activeToken) {
                    console.log("📡 Thấy quyền Student, đang check lịch sử đăng ký để giữ trạng thái nút...");
                    const historyRes = await fetch(`https://localhost:64795/api/v1/registrations/history?page=1&size=50`, {
                        method: "GET",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${activeToken}`
                        }
                    });

                    if (historyRes.ok) {
                        const historyResult = await historyRes.json();
                        // Lấy mảng danh sách từ PagedResponse (.data.items hoặc .data)
                        const historyList = historyResult.data?.items || historyResult.data || [];

                        // Dò tìm xem ID sự kiện hiện tại có nằm trong lịch sử đã đăng ký của Student không
                        const checked = historyList.some(item =>
                            item.eventId === Number(eventId) ||
                            (item.event && item.event.id === Number(eventId))
                        );

                        if (checked) {
                            console.log("🎯 Xác nhận: Sinh viên này ĐÃ ĐĂNG KÝ sự kiện này từ trước!");
                            setIsRegistered(true);
                        } else {
                            setIsRegistered(false);
                        }
                    }
                }

            } catch (err) {
                console.error("💥 Lỗi kết nối tới hệ thống API Backend:", err);
            } finally {
                setLoading(false);
            }
        };

        if (eventId) {
            fetchRealData();
        }
    }, [eventId, activeToken, activeRole]);

    // 2. Xử lý bấm nút Đăng ký tham gia (Gọi tới RegistrationController)
    const handleRegisterEvent = async () => {
        if (!activeToken || activeRole === "Guest") {
            alert("⚠️ Bồ cần đăng nhập trước khi đăng ký tham gia sự kiện nhé!");
            return;
        }

        setSubmitting(true);
        try {
            console.log("🚀 Đang gọi API đăng ký sự kiện thật: POST api/v1/registrations");

            const res = await fetch(`https://localhost:64795/api/v1/registrations`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${activeToken}`
                },
                body: JSON.stringify({
                    eventId: Number(eventId)
                })
            });

            if (res.ok) {
                const result = await res.json(); // Đọc cục ApiResponse trả về từ .NET

                // 🌟 SỬA TRIỆT ĐỂ Ở ĐÂY: Phải check đúng biến 'success' của Backend trả về
                if (result.success === true) {
                    setIsRegistered(true);
                    setEvent(prev => prev ? { ...prev, registeredCount: (prev.registeredCount || 0) + 1 } : null);
                    alert("🎉 Đăng ký tham gia sự kiện thành công!");
                } else {
                    // Thực tại: Nếu Backend trả về success: false (Ví dụ: "Sự kiện chưa mở đăng ký.")
                    setIsRegistered(false); // Giữ nguyên nút đăng ký, không cho hóa xanh
                    alert(`⚠️ Không thể đăng ký: ${result.message || "Sự kiện chưa mở đăng ký."}`);
                }
            } else {
                // Xử lý các lỗi HTTP nghiêm trọng khác (400 Bad Request, 401 Unauthorized...)
                const errorData = await res.json().catch(() => null);
                alert(`❌ Lỗi hệ thống: ${errorData?.message || "Vui lòng kiểm tra lại."}`);
            }

        } catch (err) {
            console.error("Lỗi khi đăng ký:", err);
            alert("❌ Không thể kết nối tới Backend.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#030712] flex items-center justify-center text-slate-400 font-medium">
                <div className="animate-pulse flex flex-col items-center gap-3">
                    <span className="text-2xl">⏳</span> Đang tải dữ liệu thực tế từ máy chủ...
                </div>
            </div>
        );
    }

    if (!event) return <div className="text-center p-10 text-rose-400">❌ Không tìm thấy thông tin sự kiện trên hệ thống!</div>;

    // Định dạng ngày giờ hiển thị
    const formatDate = (isoStr) => {
        if (!isoStr) return "Chưa cập nhật";
        const d = new Date(isoStr);
        return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')} - Ngày ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    };

    return (
        <div className="min-h-screen bg-[#030712] text-white pt-6 pb-16 px-4">
            <div className="max-w-4xl mx-auto">

                {/* Nút quay lại danh sách */}
                <button
                    onClick={onBack}
                    className="mb-6 bg-slate-900/80 border border-slate-800 hover:border-slate-700 text-slate-300 px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-lg"
                >
                    ← Quay lại danh sách
                </button>

                {/* Khung nội dung chính */}
                <div className="bg-slate-900/60 border border-slate-800/80 rounded-3xl backdrop-blur-xl overflow-hidden shadow-2xl">

                    {/* BANNER SỰ KIỆN */}
                    <div className="h-64 sm:h-80 w-full relative">
                        <img
                            src={event.bannerUrl || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80"}
                            alt={event.title}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/20 to-transparent"></div>
                        <span className="absolute bottom-4 left-6 bg-orange-600 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-lg uppercase tracking-wider">
                            🔥 Sắp diễn ra
                        </span>
                    </div>

                    {/* THÔNG TIN CHI TIẾT */}
                    <div className="p-6 sm:p-8">
                        <p className="text-xs font-bold uppercase tracking-widest text-orange-400 mb-2">{event.organizerName || "Ban Tổ Chức"}</p>
                        <h1 className="text-2xl sm:text-3xl font-black mb-6 leading-tight bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                            {event.title}
                        </h1>

                        {/* Grid thông số nhanh */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                            <div className="bg-slate-950/50 border border-slate-800/60 p-4 rounded-xl flex items-center gap-3">
                                <span className="text-xl">📅</span>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Thời gian bắt đầu</p>
                                    <p className="text-xs font-semibold text-slate-200 mt-0.5">{formatDate(event.startTime)}</p>
                                </div>
                            </div>
                            <div className="bg-slate-950/50 border border-slate-800/60 p-4 rounded-xl flex items-center gap-3">
                                <span className="text-xl">📍</span>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Địa điểm tổ chức</p>
                                    <p className="text-xs font-semibold text-slate-200 mt-0.5">{event.location || "Chưa xác định"}</p>
                                </div>
                            </div>
                            <div className="bg-slate-950/50 border border-slate-800/60 p-4 rounded-xl flex items-center gap-3">
                                <span className="text-xl">🎟️</span>
                                <div>
                                    <p className="text-[10px] uppercase font-bold text-slate-500">Số lượng chỗ ngồi</p>
                                    <p className="text-xs font-semibold text-orange-400 mt-0.5">
                                        {event.registeredCount || 0} / {event.slots || "Không giới hạn"} slot đã đăng ký
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Phần mô tả nội dung */}
                        <div className="border-t border-slate-800/80 pt-6">
                            <h3 className="text-sm uppercase font-black tracking-wider text-slate-400 mb-3">Giới thiệu sự kiện</h3>
                            <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                                {event.description || "Chưa có mô tả chi tiết cho sự kiện này."}
                            </p>
                        </div>

                        {/* KHU VỰC HÀNH ĐỘNG (NÚT ĐĂNG KÝ) */}
                        <div className="mt-10 border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                            <div className="text-center sm:text-left">
                                <p className="text-xs text-slate-400">Vé tham gia hoàn toàn miễn phí dành cho sinh viên FPT</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">* Yêu cầu check-in bằng khuôn mặt tại sảnh sự kiện</p>
                            </div>

                            {isRegistered ? (
                                <button
                                    disabled
                                    className="w-full sm:w-auto bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-8 py-3 rounded-xl text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/20"
                                >
                                    ✓ Đã ghi danh tham gia
                                </button>
                            ) : (
                                <button
                                    onClick={handleRegisterEvent}
                                    disabled={submitting || activeRole === "Organizer" || activeRole === "Admin"}
                                    className="w-full sm:w-auto bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-black uppercase tracking-wider text-sm px-10 py-3 rounded-xl shadow-xl transition-all disabled:opacity-50"
                                >
                                    {submitting ? "Đang xử lý..." : (activeRole === "Organizer" || activeRole === "Admin") ? "Tài khoản BTC/Admin không cần đăng ký" : "🚀 Đăng ký tham gia ngay"}
                                </button>
                            )}
                        </div>

                    </div>
                </div>

            </div>
        </div>
    );
}