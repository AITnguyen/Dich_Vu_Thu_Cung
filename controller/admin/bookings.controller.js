// Quản lý và xác nhận lịch đặt dịch vụ/phòng lưu trú phía Admin
const db = require("../../config/database");
const HOA_DON = require("../../models/HOA_DON.model");

const TABLES = {
  services: {
    table: "SU_DUNG_DICH_VU",
    id: "SDDV_ID",
    amount: "SDDV_THANHTIEN",
    bookingStatus: "SDDV_TRANGTHAI_DAT",
    paymentMethod: "SDDV_PHUONGTHUCTT",
    paymentStatus: "SDDV_THANHTOAN",
  },
  rooms: {
    table: "SU_DUNG_PHONG",
    id: "SDP_ID",
    amount: "SDP_TONGTIEN",
    bookingStatus: "SDP_TRANGTHAI_DAT",
    paymentMethod: "SDP_PHUONGTHUCTT",
    paymentStatus: "SDP_THANHTOAN",
  },
};

const BOOKINGS_PAGE_SIZE = 10;

module.exports.index = async (req, res) => {
  try {
    const allowedTypes = ["services", "rooms"];
    const currentType = allowedTypes.includes(req.query.type)
      ? req.query.type
      : "";
    const search = String(req.query.search || "").trim();

    const unionSql = `
      SELECT
        'services' AS type,
        s.SDDV_ID AS id,
        CONCAT('#DV-', s.SDDV_ID) AS orderCode,
        c.KH_HOTEN AS customerName,
        c.KH_SDT AS customerPhone,
        p.TN_TEN AS petName,
        d.DV_TEN AS itemName,
        DATE_FORMAT(s.SDDV_NGAYSUDUNG, '%d/%m/%Y • %H:%i') AS startAt,
        NULL AS endAt,
        0 AS isEarlyComplete,
        s.SDDV_THANHTIEN AS amount,
        s.SDDV_TRANGTHAI_DAT AS bookingStatus,
        s.SDDV_PHUONGTHUCTT AS paymentMethod,
        s.SDDV_THANHTOAN AS paymentStatus,
        s.SDDV_NGAYDAT AS createdAt
      FROM SU_DUNG_DICH_VU s
      JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
      JOIN KHACH_HANG c ON c.KH_ID = p.KH_ID
      JOIN DICH_VU d ON d.DV_ID = s.DV_ID

      UNION ALL

      SELECT
        'rooms' AS type,
        s.SDP_ID AS id,
        CONCAT('#PH-', s.SDP_ID) AS orderCode,
        c.KH_HOTEN AS customerName,
        c.KH_SDT AS customerPhone,
        p.TN_TEN AS petName,
        r.PHONG_TEN AS itemName,
        DATE_FORMAT(s.SDP_NGAYNHAN, '%d/%m/%Y') AS startAt,
        DATE_FORMAT(s.SDP_NGAYTRA, '%d/%m/%Y') AS endAt,
        CASE WHEN s.SDP_NGAYTRA > NOW() THEN 1 ELSE 0 END AS isEarlyComplete,
        s.SDP_TONGTIEN AS amount,
        s.SDP_TRANGTHAI_DAT AS bookingStatus,
        s.SDP_PHUONGTHUCTT AS paymentMethod,
        s.SDP_THANHTOAN AS paymentStatus,
        s.SDP_NGAYDAT AS createdAt
      FROM SU_DUNG_PHONG s
      JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
      JOIN KHACH_HANG c ON c.KH_ID = p.KH_ID
      JOIN PHONG r ON r.PHONG_ID = s.PHONG_ID
    `;

    const whereClauses = [];
    const whereParams = [];
    if (currentType) {
      whereClauses.push("type = ?");
      whereParams.push(currentType);
    }
    if (search) {
      whereClauses.push(
        "(orderCode LIKE ? OR customerName LIKE ? OR COALESCE(customerPhone, '') LIKE ? OR petName LIKE ? OR itemName LIKE ?)",
      );
      const keyword = `%${search}%`;
      whereParams.push(keyword, keyword, keyword, keyword, keyword);
    }
    const whereSql = whereClauses.length
      ? `WHERE ${whereClauses.join(" AND ")}`
      : "";

    const [[countRow]] = await db.query(
      `SELECT COUNT(*) AS total FROM (${unionSql}) AS bookings ${whereSql}`,
      whereParams,
    );
    const totalRecords = Number(countRow?.total || 0);
    const totalPage = Math.max(1, Math.ceil(totalRecords / BOOKINGS_PAGE_SIZE));
    const requestedPage = Number.parseInt(req.query.page, 10);
    const currentPage = Math.min(
      Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
      totalPage,
    );
    const offset = (currentPage - 1) * BOOKINGS_PAGE_SIZE;

    const [rows] = await db.query(
      `SELECT * FROM (${unionSql}) AS bookings
       ${whereSql}
       ORDER BY createdAt DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...whereParams, BOOKINGS_PAGE_SIZE, offset],
    );

    const bookings = rows.map((booking) => ({
      ...booking,
      amountText: `${Number(booking.amount || 0).toLocaleString("vi-VN")}đ`,
    }));

    res.render("admin/pages/bookings/index", {
      pageTitle: "Quản lý lịch đặt",
      path: "/bookings",
      bookings,
      currentType,
      search,
      pagination: { currentPage, totalPage },
      successMessage: req.flash("success")[0] || "",
      errorMessage: req.flash("error")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải danh sách lịch đặt:", error.message);
    req.flash("error", "Không thể tải danh sách lịch đặt.");
    res.redirect("/admin/dashboard");
  }
};

function bookingRedirectTarget(req, type, id) {
  const referrer = String(req.get("Referrer") || "");
  if (referrer.includes(`/admin/bookings/detail/${type}/${id}`)) {
    return `/admin/bookings/detail/${type}/${id}`;
  }
  return "/admin/bookings";
}

async function updateBooking(req, res, action) {
  const config = TABLES[req.params.type];
  const id = Number(req.params.id);

  if (!config || !Number.isInteger(id) || id <= 0) {
    req.flash("error", "Lịch đặt không hợp lệ.");
    return res.redirect("/admin/bookings");
  }

  const redirectTo = bookingRedirectTarget(req, req.params.type, id);

  try {
    let query;
    let params;

    if (action === "approve") {
      query = `UPDATE ${config.table}
               SET ${config.bookingStatus} = 'DaXacNhan', NV_ID = ?
               WHERE ${config.id} = ? AND ${config.bookingStatus} = 'ChoXacNhan'`;
      params = [req.authUser?.NV_ID || null, id];
    } else if (action === "reject") {
      query = `UPDATE ${config.table}
               SET ${config.bookingStatus} = 'TuChoi', NV_ID = ?
               WHERE ${config.id} = ? AND ${config.bookingStatus} = 'ChoXacNhan'`;
      params = [req.authUser?.NV_ID || null, id];
    } else if (action === "cash" || action === "transfer") {
      const expectedMethod = action === "transfer" ? "SePay" : "TienMat";
      query = `UPDATE ${config.table}
               SET ${config.paymentStatus} = 'DaThanhToan'
               WHERE ${config.id} = ?
                 AND ${config.bookingStatus} = 'DaXacNhan'
                 AND ${config.paymentMethod} = ?
                 AND ${config.paymentStatus} = 'ChuaThanhToan'`;
      params = [id, expectedMethod];
    } else if (action === "complete") {
      query = `UPDATE ${config.table}
               SET ${config.bookingStatus} = 'DaHoanThanh'
               WHERE ${config.id} = ?
                 AND ${config.bookingStatus} = 'DaXacNhan'
                 AND ${config.paymentStatus} = 'DaThanhToan'`;
      params = [id];
    } else if (action === "refund") {
      query = `UPDATE ${config.table}
               SET ${config.paymentStatus} = 'DaHoanTien'
               WHERE ${config.id} = ?
                 AND ${config.bookingStatus} = 'DaHuy'
                 AND ${config.paymentStatus} IN ('DaThanhToan', 'ChoHoanTien')`;
      params = [id];
    } else {
      req.flash("error", "Thao tác không hợp lệ.");
      return res.redirect(redirectTo);
    }

    const [result] = await db.query(query, params);
    if (!result.affectedRows) {
      req.flash("error", "Lịch không còn ở trạng thái phù hợp để cập nhật.");
      return res.redirect(redirectTo);
    }

    if (action === "cash" || action === "transfer") {
      const [infoRows] = await db.query(
        `SELECT p.KH_ID AS customerId, b.${config.amount} AS amount
         FROM ${config.table} b
         JOIN THU_NUOI p ON p.TN_ID = b.TN_ID
         WHERE b.${config.id} = ?
         LIMIT 1`,
        [id],
      );
      if (infoRows.length) {
        await HOA_DON.INSERT({
          KH_ID: infoRows[0].customerId,
          NV_ID: req.authUser?.NV_ID || null,
          HD_LOAI: req.params.type === "services" ? "service" : "room",
          HD_MA_LICH: id,
          HD_PHUONGTHUCTT: action === "transfer" ? "SePay" : "TienMat",
          HD_TONGTIEN: infoRows[0].amount,
        });
      }
    }

    const messages = {
      approve: "Đã xác nhận lịch đặt.",
      reject: "Đã từ chối lịch đặt.",
      cash: "Đã ghi nhận khách thanh toán trực tiếp.",
      transfer: "Đã ghi nhận khách thanh toán chuyển khoản.",
      complete: "Đã xác nhận hoàn thành giao dịch.",
      refund: "Đã ghi nhận hoàn tiền cho khách hàng.",
    };
    req.flash("success", messages[action] || "Cập nhật thành công.");
    return res.redirect(redirectTo);
  } catch (error) {
    console.error("Lỗi cập nhật lịch đặt:", error.message);
    req.flash("error", "Không thể cập nhật lịch đặt.");
    return res.redirect(redirectTo);
  }
}

const STATUS_META = {
  ChoXacNhan: {
    text: "Chờ xác nhận",
    badgeClass: "bg-yellow-100 text-yellow-800",
    badgeStyle: "",
    textClass: "text-yellow-700",
    textStyle: "",
  },
  DaXacNhan: {
    text: "Đã xác nhận",
    badgeClass: "bg-green-100 text-green-800",
    badgeStyle: "",
    textClass: "text-green-700",
    textStyle: "",
  },
  DaHoanThanh: {
    text: "Đã hoàn thành",
    badgeClass: "",
    badgeStyle: "background-color: #d1e7dd; color: #0f5132;",
    textClass: "",
    textStyle: "color: #0f5132;",
  },
  TuChoi: {
    text: "Đã từ chối",
    badgeClass: "bg-red-100 text-red-800",
    badgeStyle: "",
    textClass: "text-red-700",
    textStyle: "",
  },
  DaHuy: {
    text: "Đã hủy",
    badgeClass: "bg-gray-100 text-gray-700",
    badgeStyle: "",
    textClass: "text-gray-700",
    textStyle: "",
  },
};

function buildBookingDetailView(booking) {
  const codePrefix = booking.type === "services" ? "DV" : "PH";
  const typeLabel = booking.type === "services" ? "Dịch vụ" : "Phòng lưu trú";
  const statusInfo = STATUS_META[booking.bookingStatus] || {
    text: booking.bookingStatus || "—",
    badgeClass: "bg-gray-100 text-gray-700",
    badgeStyle: "",
    textClass: "text-n-800",
    textStyle: "",
  };
  const rawPaymentMethod =
    booking.paymentMethod === "SePay"
      ? "Chuyển khoản"
      : booking.paymentMethod === "TienMat"
        ? "Tiền mặt"
        : booking.paymentMethod || "—";

  let paymentMethodDisplay = rawPaymentMethod;
  let paymentMethodClass = "text-n-800";
  let paymentStatusTitle = "Trạng thái thanh toán";
  let paymentStatusText = "Chưa thanh toán";
  let paymentColorClass = "text-yellow-700";
  let totalTitle = "Tổng cộng";
  let totalAmountClass = "text-p-700";

  const status = booking.bookingStatus;
  const payStatus = booking.paymentStatus;

  if (status === "DaHuy" || status === "TuChoi") {
    if (payStatus === "DaHoanTien") {
      paymentStatusTitle = "Trạng thái hoàn tiền";
      paymentStatusText = "Đã hoàn tiền";
      paymentColorClass = "text-green-700";
      totalTitle = "Số tiền đã hoàn";
      totalAmountClass = "text-green-700";
    } else if (payStatus === "ChoHoanTien") {
      paymentStatusTitle = "Trạng thái hoàn tiền";
      paymentStatusText = "Đang chờ hoàn tiền";
      paymentColorClass = "text-amber-700";
      totalTitle = "Số tiền chờ hoàn";
      totalAmountClass = "text-amber-700";
    } else if (payStatus === "DaThanhToan") {
      paymentStatusTitle = "Trạng thái hoàn tiền";
      paymentStatusText = "Chưa hoàn tiền";
      paymentColorClass = "text-amber-700";
      totalTitle = "Số tiền cần hoàn";
      totalAmountClass = "text-amber-700";
    } else {
      const reason = status === "TuChoi" ? "Đơn bị từ chối" : "Đơn đã hủy";
      paymentMethodDisplay = "Không áp dụng";
      paymentMethodClass = "text-n-500";
      paymentStatusText = `Không phát sinh (${reason})`;
      paymentColorClass = "text-n-500";
      totalTitle =
        status === "TuChoi" ? "Giá trị đơn (đã từ chối)" : "Giá trị đơn (đã hủy)";
      totalAmountClass = "line-through text-n-500";
    }
  } else if (status === "DaHoanThanh") {
    if (payStatus === "DaThanhToan") {
      paymentStatusText = "Đã thanh toán";
      paymentColorClass = "text-green-700";
    }
  } else if (status === "DaXacNhan") {
    if (payStatus === "DaThanhToan") {
      paymentStatusText = "Đã thanh toán";
      paymentColorClass = "text-green-700";
      totalTitle = "Đã thanh toán";
      totalAmountClass = "text-green-700";
    } else {
      totalTitle = "Cần thanh toán";
    }
  } else if (status === "ChoXacNhan") {
    totalTitle = "Tổng tiền dự kiến";
  }

  return {
    codePrefix,
    orderCode: `#${codePrefix}-${booking.id}`,
    typeLabel,
    handlerName: booking.staffName || booking.cashierName || "",
    canPrintInvoice: status === "DaHoanThanh",
    statusText: statusInfo.text,
    statusBadgeClass: statusInfo.badgeClass,
    statusBadgeStyle: statusInfo.badgeStyle,
    statusTextClass: statusInfo.textClass,
    statusTextStyle: statusInfo.textStyle,
    paymentMethodDisplay,
    paymentMethodClass,
    paymentStatusTitle,
    paymentStatusLabel: `${paymentStatusTitle}:`,
    paymentStatusText,
    paymentColorClass,
    totalTitle,
    totalLabel: `${totalTitle}:`,
    totalAmountClass,
  };
}

module.exports.detail = async (req, res) => {
  const type = req.params.type;
  const id = Number(req.params.id);

  if (!TABLES[type] || !Number.isInteger(id) || id <= 0) {
    req.flash("error", "Lịch đặt không hợp lệ.");
    return res.redirect("/admin/bookings");
  }

  try {
    let query;

    if (type === "services") {
      query = `
        SELECT
          s.SDDV_ID AS id,
          DATE_FORMAT(s.SDDV_NGAYSUDUNG, '%d/%m/%Y • %H:%i') AS startAt,
          DATE_FORMAT(s.SDDV_NGAYDAT, '%d/%m/%Y • %H:%i') AS createdAt,
          0 AS isEarlyComplete,
          s.SDDV_THANHTIEN AS amount,
          s.SDDV_TRANGTHAI_DAT AS bookingStatus,
          s.SDDV_PHUONGTHUCTT AS paymentMethod,
          s.SDDV_THANHTOAN AS paymentStatus,
          s.SDDV_MAKHOAN AS paymentCode,
          c.KH_ID AS customerId,
          c.KH_HOTEN AS customerName,
          c.KH_SDT AS customerPhone,
          c.KH_EMAIL AS customerEmail,
          p.TN_TEN AS petName,
          p.TN_CANNANG AS petWeight,
          g.GIONG_LOAI AS petSpecies,
          d.DV_TEN AS itemName,
          s.SDDV_THANHTIEN AS unitPrice,
          n.NV_HOTEN AS staffName,
          h.HD_ID AS invoiceId,
          DATE_FORMAT(h.HD_NGAYLAP, '%d/%m/%Y %H:%i') AS invoiceDate,
          nc.NV_HOTEN AS cashierName,
          'services' AS type
        FROM SU_DUNG_DICH_VU s
        JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
        LEFT JOIN GIONG g ON g.GIONG_ID = p.GIONG_ID
        JOIN KHACH_HANG c ON c.KH_ID = p.KH_ID
        JOIN DICH_VU d ON d.DV_ID = s.DV_ID
        LEFT JOIN NHAN_VIEN n ON n.NV_ID = s.NV_ID
        LEFT JOIN HOA_DON h ON h.HD_LOAI = 'service' AND h.HD_MA_LICH = s.SDDV_ID
        LEFT JOIN NHAN_VIEN nc ON nc.NV_ID = h.NV_ID
        WHERE s.SDDV_ID = ?
        LIMIT 1
      `;
    } else {
      query = `
        SELECT
          s.SDP_ID AS id,
          DATE_FORMAT(s.SDP_NGAYNHAN, '%d/%m/%Y') AS startAt,
          DATE_FORMAT(s.SDP_NGAYTRA, '%d/%m/%Y') AS endAt,
          DATE_FORMAT(s.SDP_NGAYDAT, '%d/%m/%Y • %H:%i') AS createdAt,
          GREATEST(DATEDIFF(s.SDP_NGAYTRA, s.SDP_NGAYNHAN), 1) AS dayCount,
          CASE WHEN s.SDP_NGAYTRA > NOW() THEN 1 ELSE 0 END AS isEarlyComplete,
          s.SDP_TONGTIEN AS amount,
          s.SDP_TRANGTHAI_DAT AS bookingStatus,
          s.SDP_PHUONGTHUCTT AS paymentMethod,
          s.SDP_THANHTOAN AS paymentStatus,
          s.SDP_MAKHOAN AS paymentCode,
          c.KH_ID AS customerId,
          c.KH_HOTEN AS customerName,
          c.KH_SDT AS customerPhone,
          c.KH_EMAIL AS customerEmail,
          p.TN_TEN AS petName,
          p.TN_CANNANG AS petWeight,
          g.GIONG_LOAI AS petSpecies,
          r.PHONG_TEN AS itemName,
          ROUND(s.SDP_TONGTIEN / GREATEST(DATEDIFF(s.SDP_NGAYTRA, s.SDP_NGAYNHAN), 1)) AS unitPrice,
          n.NV_HOTEN AS staffName,
          h.HD_ID AS invoiceId,
          DATE_FORMAT(h.HD_NGAYLAP, '%d/%m/%Y %H:%i') AS invoiceDate,
          nc.NV_HOTEN AS cashierName,
          'rooms' AS type
        FROM SU_DUNG_PHONG s
        JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
        LEFT JOIN GIONG g ON g.GIONG_ID = p.GIONG_ID
        JOIN KHACH_HANG c ON c.KH_ID = p.KH_ID
        JOIN PHONG r ON r.PHONG_ID = s.PHONG_ID
        LEFT JOIN NHAN_VIEN n ON n.NV_ID = s.NV_ID
        LEFT JOIN HOA_DON h ON h.HD_LOAI = 'room' AND h.HD_MA_LICH = s.SDP_ID
        LEFT JOIN NHAN_VIEN nc ON nc.NV_ID = h.NV_ID
        WHERE s.SDP_ID = ?
        LIMIT 1
      `;
    }

    const [rows] = await db.query(query, [id]);
    const booking = rows[0];

    if (!booking) {
      req.flash("error", "Không tìm thấy lịch đặt.");
      return res.redirect("/admin/bookings");
    }

    booking.amountText = `${Number(booking.amount || 0).toLocaleString("vi-VN")}đ`;
    booking.unitPriceText = `${Number(booking.unitPrice || 0).toLocaleString("vi-VN")}đ`;

    const petDetails = [];
    if (booking.petSpecies) petDetails.push(booking.petSpecies);
    if (booking.petWeight !== null && booking.petWeight !== undefined) {
      petDetails.push(`${booking.petWeight} kg`);
    }
    booking.petDisplay = petDetails.length
      ? `${booking.petName} (${petDetails.join(" • ")})`
      : booking.petName || "—";
    booking.timeDisplay = booking.endAt
      ? `${booking.startAt || "—"} - ${booking.endAt} (${booking.dayCount} ngày)`
      : booking.startAt || "—";

    const detailView = buildBookingDetailView(booking);
    const initialShowInvoice =
      req.query.mode === "invoice" && detailView.canPrintInvoice;

    return res.render("admin/pages/bookings/detail", {
      pageTitle: initialShowInvoice ? "Hóa đơn thanh toán" : "Chi tiết giao dịch",
      path: "/bookings",
      booking,
      detailView,
      initialShowInvoice,
      successMessage: req.flash("success")[0] || "",
      errorMessage: req.flash("error")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải chi tiết lịch đặt:", error.message);
    req.flash("error", "Không thể tải chi tiết lịch đặt.");
    return res.redirect("/admin/bookings");
  }
};

module.exports.approve = (req, res) => updateBooking(req, res, "approve");
module.exports.reject = (req, res) => updateBooking(req, res, "reject");
module.exports.markCashPaid = (req, res) => updateBooking(req, res, "cash");
module.exports.markTransferPaid = (req, res) => updateBooking(req, res, "transfer");
module.exports.markCompleted = (req, res) => updateBooking(req, res, "complete");
module.exports.markRefunded = (req, res) => updateBooking(req, res, "refund");
