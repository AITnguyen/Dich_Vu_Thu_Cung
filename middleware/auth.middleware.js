const keycloak = require("../server/keycloak.server");
const KhachHang = require("../models/KHACH_HANG.model");
const NhanVien = require("../models/NHAN_VIEN.model");

// Bộ nhớ tạm chống Race Condition khi nhiều request cùng refresh 1 token lúc chuyển trang
const refreshLocks = new Map();

// Hàm tiện ích: Giải mã nhanh JWT (Access Token) để lấy thông tin (sub, exp) không cần gọi mạng
function decodeJwtPayload(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = Buffer.from(base64, "base64").toString("utf8");
    return JSON.parse(jsonPayload);
  } catch (err) {
    return null;
  }
}

// Hàm tiện ích: Đảm bảo session được lưu xuống Store trước khi chuyển bước
function saveSessionAsync(req) {
  return new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    req.session.save((err) => {
      if (err) {
        console.error("Lỗi lưu session:", err);
        return reject(err);
      }
      resolve();
    });
  });
}

/**
 * Lấy thông tin Token đang hoạt động hoặc tự động Refresh nếu hết hạn
 */
async function getActiveToken(req) {
  if (!req.session || !req.session.accessToken) return null;

  const BUFFER_TIME_MS = 15 * 1000; // Làm mới sớm trước 15 giây khi sắp hết hạn
  const now = Date.now();

  // 1. Kiểm tra nhanh qua thời gian hết hạn lưu trong session hoặc trong JWT
  const decoded = decodeJwtPayload(req.session.accessToken);
  const tokenExpMs = decoded?.exp ? decoded.exp * 1000 : req.session.expiresAt;

  const isStillValidLocally = tokenExpMs && now + BUFFER_TIME_MS < tokenExpMs;

  if (isStillValidLocally) {
    try {
      const status = await keycloak.statusToken(req.session.accessToken);
      if (status && status.active) {
        return status;
      }
    } catch (error) {
      // Nếu statusToken ném lỗi (VD: 401 do token hết hạn trên Keycloak),
      // KHÔNG throw lỗi ở đây mà để code chạy tiếp xuống phần Refresh Token bên dưới!
      console.warn(
        "Access Token không còn hiệu lực, chuyển sang Refresh Token:",
        error.message,
      );
    }
  }

  // 2. Nếu không có Refresh Token thì kết thúc phiên
  const currentRefreshToken = req.session.refreshToken;
  if (!currentRefreshToken) return null;

  // 3. Thực hiện Refresh Token (có cơ chế khóa tránh 2 request cùng refresh 1 lúc)
  const lockKey = req.sessionID || currentRefreshToken;

  if (refreshLocks.has(lockKey)) {
    try {
      return await refreshLocks.get(lockKey);
    } catch {
      return null;
    }
  }

  const refreshPromise = (async () => {
    try {
      const tokens = await keycloak.refreshToken(currentRefreshToken);
      if (!tokens || !tokens.access_token) return null;

      // Cập nhật token mới vào session
      req.session.accessToken = tokens.access_token;
      if (tokens.refresh_token) {
        req.session.refreshToken = tokens.refresh_token;
      }
      req.session.expiresAt = Date.now() + (tokens.expires_in || 300) * 1000;

      // BẮT BUỘC: Lưu session ngay lập tức để các trang sau nhận được token mới
      await saveSessionAsync(req);

      // Lấy thông tin từ token mới (ưu tiên gọi statusToken, nếu lỗi mạng nhẹ thì fallback qua JWT decode)
      try {
        const newStatus = await keycloak.statusToken(tokens.access_token);
        if (newStatus && newStatus.active) return newStatus;
      } catch (err) {
        console.warn("Dùng thông tin giải mã trực tiếp từ Access Token mới.");
      }

      const newDecoded = decodeJwtPayload(tokens.access_token);
      return newDecoded ? { ...newDecoded, active: true } : null;
    } catch (error) {
      console.error(
        "Refresh Token thất bại hoặc đã hết hạn:",
        error.response?.data || error.message,
      );
      return null; // Trả về null để middleware xử lý redirect êm ái
    } finally {
      refreshLocks.delete(lockKey);
    }
  })();

  refreshLocks.set(lockKey, refreshPromise);
  return await refreshPromise;
}

/**
 * Gắn thông tin user vào res.locals cho các trang public
 */
function attachSessionUser(req, res, next) {
  const auth = req.session?.auth;

  res.locals.khach_hang =
    auth?.type === "customer"
      ? { fullName: auth.fullName, email: auth.email }
      : null;

  res.locals.admin =
    auth?.type === "admin"
      ? { fullName: auth.fullName, email: auth.email }
      : null;

  next();
}

/**
 * Middleware bảo vệ route Khách Hàng
 */
async function requireCustomer(req, res, next) {
  try {
    const auth = req.session?.auth;
    if (!auth || auth.type !== "customer") {
      req.flash("error", "Vui lòng đăng nhập để tiếp tục.");
      return res.redirect("/auth/signin");
    }

    const token = await getActiveToken(req);
    if (!token || token.sub !== auth.keycloakId) {
      req.flash("error", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      return res.redirect("/auth/signin");
    }

    const user = await KhachHang.SELECT_KH("KH_ID", auth.userId);
    if (
      !user ||
      user.KH_TRANGTHAI !== "active" ||
      user.KH_KEYCLOAK !== token.sub
    ) {
      req.flash("error", "Tài khoản không hoạt động hoặc không hợp lệ.");
      return res.redirect("/auth/signin");
    }

    req.authUser = user;
    res.locals.khach_hang = { fullName: user.KH_HOTEN, email: user.KH_EMAIL };
    return next();
  } catch (error) {
    console.error("Lỗi xác thực khách hàng:", error);
    req.flash("error", "Không thể xác thực tài khoản. Vui lòng đăng nhập lại.");
    return res.redirect("/auth/signin");
  }
}

/**
 * Middleware bảo vệ route Quản Trị Viên (Admin)
 */
async function requireAdmin(req, res, next) {
  try {
    const auth = req.session?.auth;
    if (!auth || auth.type !== "admin") {
      req.flash("error", "Vui lòng đăng nhập quản trị viên để tiếp tục.");
      return res.redirect("/admin/auth/signin");
    }

    const token = await getActiveToken(req);
    if (!token || token.sub !== auth.keycloakId) {
      req.flash("error", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      return res.redirect("/admin/auth/signin");
    }

    const roles = await keycloak.getRealmRoles(token.sub);
    const adminRole = process.env.KEYCLOAK_ROLE_ADMIN || "ADMIN";
    if (
      !Array.isArray(roles) ||
      !roles.some((role) => role.name === adminRole)
    ) {
      req.flash("error", "Tài khoản không có quyền quản trị.");
      return res.redirect("/admin/auth/signin");
    }

    const user = await NhanVien.SELECT_NV("NV_ID", auth.userId);
    if (
      !user ||
      user.NV_TRANGTHAI !== "active" ||
      user.NV_KEYCLOAK !== token.sub
    ) {
      req.flash("error", "Tài khoản nhân viên không hoạt động.");
      return res.redirect("/admin/auth/signin");
    }

    const userLevel =
      user.CV_LEVEL !== null && user.CV_LEVEL !== undefined
        ? Number(user.CV_LEVEL)
        : 1;
    const isHighestAdmin = userLevel === 1;

    user.level = userLevel;
    user.roleName = user.CV_TEN || "Quản trị viên cấp cao";
    user.isHighestAdmin = isHighestAdmin;

    req.authUser = user;
    res.locals.admin = {
      fullName: user.NV_HOTEN,
      email: user.NV_EMAIL,
      roleName: user.roleName,
      level: userLevel,
      isHighestAdmin,
    };
    return next();
  } catch (error) {
    console.error("Lỗi xác thực quản trị viên:", error);
    req.flash("error", "Không thể xác thực quyền quản trị.");
    return res.redirect("/admin/auth/signin");
  }
}

module.exports = { attachSessionUser, requireCustomer, requireAdmin };
