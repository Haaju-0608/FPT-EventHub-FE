// src/services/api.js
// ─────────────────────────────────────────────────────────────────────────────
//  FPTEventHub — Real API Service Layer (Kết nối trực tiếp .NET Backend)
// ─────────────────────────────────────────────────────────────────────────────

// 🌟 Đổi cổng port cho đúng với cổng Backend đang chạy trên máy bồ (ví dụ: 64795)
const BASE_URL = import.meta.env.VITE_API_BASE ?? "https://localhost:64795/api/v1";

// Hàm helper để gộp các cấu hình fetch cho gọn
async function request(endpoint, options = {}) {
  const token = localStorage.getItem("access_token");

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  // Nếu đã đăng nhập và có token, tự động đính vào Header luôn
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
  
  // Xử lý nhanh trường hợp Token hết hạn hoặc không có quyền để FE không sập vô cớ
  if (response.status === 401 || response.status === 403) {
    throw new Error("Phiên đăng nhập hết hạn hoặc bạn không có quyền thực hiện hành động này.");
  }

  const result = await response.json();

  if (!response.ok) {
    // Trả về lỗi từ Backend nếu có (ví dụ: "Sự kiện đã bắt đầu, không thể đăng ký")
    throw new Error(result.message || "Đã xảy ra lỗi hệ thống.");
  }

  return result; // Trả về dạng { success: true, message: "...", data: ... }
}

// ─── 1. Auth API ─────────────────────────────────────────────────────────────────
export async function login(email, password) {
  const result = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  // Đăng nhập thành công thì lưu token vào máy
  if (result.success && result.data?.accessToken) {
    localStorage.setItem("access_token", result.data.accessToken);
  }
  return result;
}

export async function register(userData) {
  return await request("/auth/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

// ─── 2. Master Data API ───────────────────────────────────────────────────────────
export async function getCampuses() {
  const result = await request("/master-data/campuses");

  if (result.success && Array.isArray(result.data)) {
    return {
      success: true,
      data: result.data.map(c => ({
        value: c.campusCode || c.id,
        label: c.campusName
      }))
    };
  }
  return result;
}

// ─── 3. Events API (Dành cho trang chủ / danh sách chung) ─────────────────────────
export async function getEvents() {
  try {
    const result = await request("/events?page=1&size=10");

    if (result.success && result.data) {
      if (Array.isArray(result.data)) return { success: true, data: result.data };
      if (Array.isArray(result.data.items)) return { success: true, data: result.data.items };
      if (Array.isArray(result.data.list)) return { success: true, data: result.data.list };
    }
    return { success: true, data: [] };
  } catch (error) {
    console.error("Lỗi gọi API Events:", error);
    return { success: false, data: [] };
  }
}

// ─── 4. Organizer Dashboard API (Vá lỗi thiếu hàm cho bồ nè) ──────────────────────

// Tải danh sách sự kiện do chính BTC này quản lý ([HttpGet("my-events")])
export async function getMyEvents(page = 1, size = 10, status = null) {
  try {
    let url = `/events/my-events?page=${page}&size=${size}`;
    if (status) url += `&status=${status}`;
    
    const result = await request(url);

    if (result.success && result.data) {
      if (Array.isArray(result.data)) return { success: true, data: result.data };
      if (Array.isArray(result.data.items)) return { success: true, data: result.data.items };
    }
    return { success: true, data: [] };
  } catch (error) {
    console.error("Lỗi lấy sự kiện của tôi:", error);
    return { success: false, data: [] };
  }
}

// Tạo sự kiện mới ([HttpPost] tại EventController)
export async function createEvent(eventData) {
  return await request("/events", {
    method: "POST",
    body: JSON.stringify(eventData),
  });
}

// Xem danh sách sinh viên đăng ký theo Event ID ([HttpGet("event/{eventId:int}")])
export async function getEventRegistrations(eventId) {
  try {
    const result = await request(`/registrations/event/${eventId}`);
    
    if (result.success && result.data) {
      if (Array.isArray(result.data)) return { success: true, data: result.data };
      if (Array.isArray(result.data.items)) return { success: true, data: result.data.items };
    }
    return { success: true, data: [] };
  } catch (error) {
    console.error("Lỗi lấy danh sách sinh viên đăng ký:", error);
    return { success: false, data: [] };
  }
}

// Mở phiên điểm danh bằng Camera AI ([HttpPost("session")])
export async function openCheckinSession(eventId) {
  // Vì nhận int eventId từ QueryString ở Backend, ta truyền parameter trên URL
  return await request(`/checkin/session?eventId=${eventId}`, {
    method: "POST",
  });
}

// Lấy báo cáo thống kê Feedback & Thống kê sự kiện ([HttpGet("analytics/events/{eventId:int}/report")])
export async function getEventReport(eventId) {
  return await request(`/analytics/events/${eventId}/report`);
}

// Xuất file Excel danh sách sinh viên đăng ký sự kiện ([HttpGet("event/{eventId:int}/export-excel")])
export async function exportExcel(eventId) {
  try {
    const token = localStorage.getItem("access_token");
    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    // Lưu ý cực lớn: Vì file Excel là dữ liệu nhị phân (FileResult/Blob), 
    // không thể parse qua .json() của hàm request() chung được nên phải dùng fetch riêng ở đây bồ nhé.
    const response = await fetch(`${BASE_URL}/registrations/event/${eventId}/export-excel`, {
      headers,
    });

    if (!response.ok) throw new Error("Không thể tải file Excel từ hệ thống.");

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    
    // Giả lập click chuột ẩn để trình duyệt tự kích hoạt tải file về máy
    const a = document.createElement("a");
    a.href = url;
    a.download = `DanhSachDangKy_Event_${eventId}.xlsx`;
    document.body.appendChild(a);
    a.click();
    
    // Giải phóng bộ nhớ tạm sau khi tải xong
    a.remove();
    window.URL.revokeObjectURL(url);

    return { success: true, message: "Tải file Excel thành công" };
  } catch (error) {
    console.error("Lỗi xuất file Excel:", error);
    throw error;
  }
}