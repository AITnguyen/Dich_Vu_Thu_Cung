// Đặt dịch vụ, đặt phòng lưu trú và thanh toán SePay phía Client
const crypto = require("crypto");
const db = require("../../config/database");
const sepay = require("../../helper/sepay.helper");
const HOA_DON = require("../../models/HOA_DON.model");
const {
  positiveId,
  getFlashMessages: pageMessages,
} = require("../../helper/common.helper");

const TIME_SLOTS = [
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
];

const SERVICE_STATUS = {
  table: "SU_DUNG_DICH_VU",
  id: "SDDV_ID",
  petId: "TN_ID",
  date: "SDDV_NGAYSUDUNG",
  amount: "SDDV_THANHTIEN",
  bookingStatus: "SDDV_TRANGTHAI_DAT",
  paymentMethod: "SDDV_PHUONGTHUCTT",
  paymentStatus: "SDDV_THANHTOAN",
  invoice: "SDDV_MAKHOAN",
  prefix: "DV",
};

const ROOM_STATUS = {
  table: "SU_DUNG_PHONG",
  id: "SDP_ID",
  petId: "TN_ID",
  date: "SDP_NGAYNHAN",
  endDate: "SDP_NGAYTRA",
  amount: "SDP_TONGTIEN",
  bookingStatus: "SDP_TRANGTHAI_DAT",
  paymentMethod: "SDP_PHUONGTHUCTT",
  paymentStatus: "SDP_THANHTOAN",
  invoice: "SDP_MAKHOAN",
  prefix: "PH",
};

function userError(message) {
  const err = new Error(message);
  err.isUserError = true;
  return err;
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function localToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateText, days) {
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

async function loadPets(customerId) {
  const [pets] = await db.query(
    `SELECT t.TN_ID, t.TN_TEN, t.TN_TUOI, t.TN_CANNANG,
            g.GIONG_TEN, g.GIONG_LOAI
     FROM THU_NUOI t
     LEFT JOIN GIONG g ON g.GIONG_ID = t.GIONG_ID
     WHERE t.KH_ID = ?
     ORDER BY t.TN_ID DESC`,
    [customerId],
  );

  return pets.map((pet) => {
    const details = [];
    if (pet.GIONG_LOAI) details.push(pet.GIONG_LOAI);
    if (pet.TN_CANNANG !== null && pet.TN_CANNANG !== undefined) {
      details.push(`${pet.TN_CANNANG} kg`);
    }

    return {
      id: pet.TN_ID,
      name: pet.TN_TEN,
      label: details.length
        ? `${pet.TN_TEN} (${details.join(" • ")})`
        : pet.TN_TEN,
    };
  });
}

async function resolveOrCreatePet(runner, customerId, body) {
  const existingPetId = positiveId(body.petId);
  if (existingPetId && body.petId !== "new") {
    const [petRows] = await runner.query(
      "SELECT TN_ID FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?",
      [existingPetId, customerId],
    );
    return petRows.length ? existingPetId : null;
  }

  const newPetName = String(body.newPetName || "").trim();
  if (!newPetName || newPetName.length > 255) {
    return null;
  }

  const rawAge = String(body.newPetAge || "").trim();
  const rawWeight = String(body.newPetWeight || "").trim();
  const petAge =
    rawAge !== "" && Number.isInteger(Number(rawAge)) && Number(rawAge) >= 0
      ? Number(rawAge)
      : null;
  const petWeight =
    rawWeight !== "" && Number.isFinite(Number(rawWeight)) && Number(rawWeight) >= 0
      ? Number(rawWeight)
      : null;
  const petNote = String(body.newPetNote || "").trim() || null;

  const [result] = await runner.query(
    `INSERT INTO THU_NUOI (TN_TEN, TN_TUOI, TN_CANNANG, KH_ID, TN_GHICHU)
     VALUES (?, ?, ?, ?, ?)`,
    [newPetName, petAge, petWeight, customerId, petNote],
  );

  return result.insertId || null;
}

module.exports.serviceForm = async (req, res) => {
  try {
    const serviceId = positiveId(req.params.id);
    if (!serviceId) {
      req.flash("error", "Mã dịch vụ không hợp lệ.");
      return res.redirect("/services");
    }

    const [rows] = await db.query(
      `SELECT DV_ID, DV_TEN, DV_GIA, DV_MOTA, DV_ANH
       FROM DICH_VU
       WHERE DV_ID = ? AND DV_TRANGTHAI = 'active'`,
      [serviceId],
    );

    if (!rows.length) {
      req.flash("error", "Dịch vụ không tồn tại hoặc đã dừng hoạt động.");
      return res.redirect("/services");
    }

    res.render("client/pages/booking/service", {
      pageTitle: "Đặt lịch dịch vụ",
      service: rows[0],
      price: Number(rows[0].DV_GIA).toLocaleString("vi-VN"),
      pets: await loadPets(req.authUser.KH_ID),
      timeSlots: TIME_SLOTS,
      today: localToday(),
      ...pageMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải form đặt dịch vụ:", error.message);
    req.flash("error", "Không thể tải form đặt lịch.");
    res.redirect("/services");
  }
};

module.exports.servicePost = async (req, res) => {
  const serviceId = positiveId(req.params.id);
  const date = String(req.body.date || "");
  const time = String(req.body.time || "");
  const paymentMethod = String(req.body.paymentMethod || "");

  if (!serviceId || !isIsoDate(date) || date < localToday()) {
    req.flash("error", "Vui lòng chọn ngày hẹn hợp lệ.");
    return res.redirect(`/booking/services/${req.params.id}`);
  }

  if (!TIME_SLOTS.includes(time)) {
    req.flash("error", "Khung giờ hẹn không hợp lệ.");
    return res.redirect(`/booking/services/${serviceId}`);
  }

  if (!["TienMat", "SePay"].includes(paymentMethod)) {
    req.flash("error", "Vui lòng chọn cách thanh toán.");
    return res.redirect(`/booking/services/${serviceId}`);
  }

  if (date === localToday()) {
    const now = new Date();
    const currentTime =
      `${String(now.getHours()).padStart(2, "0")}:` +
      String(now.getMinutes()).padStart(2, "0");

    if (time <= currentTime) {
      req.flash("error", "Khung giờ đã qua. Vui lòng chọn giờ khác.");
      return res.redirect(`/booking/services/${serviceId}`);
    }
  }

  try {
    const [serviceRows] = await db.query(
      `SELECT DV_ID, DV_GIA
       FROM DICH_VU
       WHERE DV_ID = ? AND DV_TRANGTHAI = 'active'`,
      [serviceId],
    );

    if (!serviceRows.length) {
      req.flash("error", "Dịch vụ không hợp lệ hoặc đã ngừng hoạt động.");
      return res.redirect("/services");
    }

    const petId = await resolveOrCreatePet(db, req.authUser.KH_ID, req.body);
    if (!petId) {
      req.flash("error", "Vui lòng chọn thú cưng hoặc nhập tên thú cưng mới.");
      return res.redirect(`/booking/services/${serviceId}`);
    }

    const amount = Number(serviceRows[0].DV_GIA);
    if (!Number.isFinite(amount) || amount <= 0) {
      req.flash("error", "Giá dịch vụ hiện không hợp lệ.");
      return res.redirect("/services");
    }

    const appointmentAt = `${date} ${time}:00`;

    await db.query(
      `INSERT INTO SU_DUNG_DICH_VU
        (TN_ID, DV_ID, NV_ID, SDDV_NGAYSUDUNG,
         SDDV_THANHTIEN, SDDV_TRANGTHAI_DAT, SDDV_PHUONGTHUCTT,
         SDDV_THANHTOAN)
       VALUES (?, ?, NULL, ?, ?, 'ChoXacNhan', ?, 'ChuaThanhToan')`,
      [petId, serviceId, appointmentAt, amount, paymentMethod],
    );

    req.flash(
      "success",
      "Đã gửi yêu cầu đặt dịch vụ. Lịch sẽ chờ quản trị viên xác nhận.",
    );
    return res.redirect("/booking/history");
  } catch (error) {
    console.error("Lỗi tạo lịch dịch vụ:", error.message);
    req.flash("error", "Không thể tạo lịch dịch vụ. Hãy thử lại.");
    return res.redirect(`/booking/services/${serviceId}`);
  }
};

module.exports.roomForm = async (req, res) => {
  try {
    const roomId = positiveId(req.params.id);
    if (!roomId) {
      req.flash("error", "Mã phòng không hợp lệ.");
      return res.redirect("/rooms");
    }

    const today = localToday();

    const [rows] = await db.query(
      `SELECT p.PHONG_ID, p.PHONG_TEN, p.PHONG_SL, p.PHONG_GIANGAY,
              p.PHONG_MOTA, p.PHONG_ANH,
              (
                SELECT COUNT(*)
                FROM SU_DUNG_PHONG s
                WHERE s.PHONG_ID = p.PHONG_ID
                  AND (s.SDP_NGAYTRA IS NULL OR s.SDP_NGAYTRA > NOW())
                  AND COALESCE(s.SDP_TRANGTHAI_DAT, 'DaXacNhan') NOT IN ('TuChoi', 'DaHuy', 'DaHoanThanh', 'Huy')
              ) AS occupiedCount
       FROM PHONG p
       WHERE p.PHONG_ID = ? AND p.PHONG_TRANGTHAI = 'active'`,
      [roomId],
    );

    if (!rows.length) {
      req.flash("error", "Phòng không tồn tại hoặc đã dừng hoạt động.");
      return res.redirect("/rooms");
    }

    const room = rows[0];
    const capacity = Number(room.PHONG_SL || 0);
    const occupied = Math.min(capacity, Number(room.occupiedCount || 0));
    const remainingCapacity = Math.max(0, capacity - occupied);

    if (occupied >= capacity) {
      req.flash(
        "error",
        `Phòng "${room.PHONG_TEN}" hiện đã đầy (${occupied}/${capacity} thú cưng), không thể đặt thêm.`,
      );
      return res.redirect(`/rooms/detail/${roomId}`);
    }

    res.render("client/pages/booking/room", {
      pageTitle: "Đặt phòng lưu trú",
      room,
      occupied,
      remainingCapacity,
      price: Number(room.PHONG_GIANGAY).toLocaleString("vi-VN"),
      pets: await loadPets(req.authUser.KH_ID),
      today,
      ...pageMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải form đặt phòng:", error.message);
    req.flash("error", "Không thể tải form đặt phòng.");
    res.redirect("/rooms");
  }
};

module.exports.roomPost = async (req, res) => {
  const roomId = positiveId(req.params.id);
  const checkIn = String(req.body.checkIn || "");
  const days = Number(req.body.days);
  const paymentMethod = String(req.body.paymentMethod || "");

  if (
    !roomId ||
    !isIsoDate(checkIn) ||
    checkIn < localToday() ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 90
  ) {
    req.flash(
      "error",
      "Vui lòng nhập ngày nhận hợp lệ và số ngày từ 1 đến 90 ngày.",
    );
    return res.redirect(`/booking/rooms/${req.params.id}`);
  }

  if (!["TienMat", "SePay"].includes(paymentMethod)) {
    req.flash("error", "Vui lòng chọn cách thanh toán.");
    return res.redirect(`/booking/rooms/${roomId}`);
  }

  const checkOut = addDays(checkIn, days);
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [roomRows] = await connection.query(
      `SELECT PHONG_ID, PHONG_SL, PHONG_GIANGAY
       FROM PHONG
       WHERE PHONG_ID = ? AND PHONG_TRANGTHAI = 'active'
       FOR UPDATE`,
      [roomId],
    );

    if (!roomRows.length) {
      throw userError("Phòng lưu trú không hợp lệ.");
    }

    const [activeRows] = await connection.query(
      `SELECT COUNT(*) AS total
       FROM SU_DUNG_PHONG
       WHERE PHONG_ID = ?
         AND (SDP_NGAYTRA IS NULL OR SDP_NGAYTRA > NOW())
         AND COALESCE(SDP_TRANGTHAI_DAT, 'DaXacNhan')
             NOT IN ('TuChoi', 'DaHuy', 'DaHoanThanh', 'Huy')`,
      [roomId],
    );

    if (Number(activeRows[0].total) >= Number(roomRows[0].PHONG_SL)) {
      throw userError("Phòng lưu trú hiện đã đầy, không thể đặt thêm.");
    }

    const petId = await resolveOrCreatePet(
      connection,
      req.authUser.KH_ID,
      req.body,
    );

    if (!petId) {
      throw userError("Vui lòng chọn thú cưng hoặc nhập tên thú cưng mới.");
    }

    const [overlapRows] = await connection.query(
      `SELECT COUNT(*) AS total
       FROM SU_DUNG_PHONG
       WHERE PHONG_ID = ?
         AND SDP_NGAYNHAN < ?
         AND (SDP_NGAYTRA IS NULL OR SDP_NGAYTRA > ?)
         AND COALESCE(SDP_TRANGTHAI_DAT, 'DaXacNhan')
             NOT IN ('TuChoi', 'DaHuy', 'DaHoanThanh', 'Huy')`,
      [roomId, `${checkOut} 00:00:00`, `${checkIn} 00:00:00`],
    );

    if (Number(overlapRows[0].total) >= Number(roomRows[0].PHONG_SL)) {
      throw userError("Phòng đã hết chỗ trong khoảng ngày bạn chọn.");
    }

    const [petOverlapRows] = await connection.query(
      `SELECT COUNT(*) AS total
       FROM SU_DUNG_PHONG
       WHERE TN_ID = ?
         AND SDP_NGAYNHAN < ?
         AND SDP_NGAYTRA > ?
         AND COALESCE(SDP_TRANGTHAI_DAT, 'DaXacNhan')
             NOT IN ('TuChoi', 'DaHuy', 'DaHoanThanh', 'Huy')`,
      [petId, `${checkOut} 00:00:00`, `${checkIn} 00:00:00`],
    );

    if (Number(petOverlapRows[0].total) > 0) {
      throw userError("Thú cưng đã có lịch lưu trú trùng ngày.");
    }

    const total = Math.round(Number(roomRows[0].PHONG_GIANGAY) * days);
    if (!Number.isSafeInteger(total) || total <= 0) {
      throw userError("Tổng tiền phòng không hợp lệ.");
    }

    await connection.query(
      `INSERT INTO SU_DUNG_PHONG
        (TN_ID, PHONG_ID, SDP_NGAYNHAN, SDP_NGAYTRA, SDP_TONGTIEN,
         SDP_TRANGTHAI_DAT, SDP_PHUONGTHUCTT, SDP_THANHTOAN)
       VALUES (?, ?, ?, ?, ?, 'ChoXacNhan', ?, 'ChuaThanhToan')`,
      [
        petId,
        roomId,
        `${checkIn} 00:00:00`,
        `${checkOut} 00:00:00`,
        total,
        paymentMethod,
      ],
    );

    await connection.commit();
    req.flash(
      "success",
      "Đã gửi yêu cầu đặt phòng. Lịch sẽ chờ quản trị viên xác nhận.",
    );
    return res.redirect("/booking/history");
  } catch (error) {
    await connection.rollback();
    console.error("Lỗi tạo lịch phòng:", error.message);
    req.flash(
      "error",
      error.isUserError
        ? error.message
        : "Không thể tạo lịch phòng. Vui lòng thử lại.",
    );
    return res.redirect(`/booking/rooms/${roomId}`);
  } finally {
    connection.release();
  }
};

module.exports.history = async (req, res) => {
  try {
    const customerId = req.authUser.KH_ID;

    const [rows] = await db.query(
      `SELECT * FROM (
         SELECT
           'service' AS kind,
           s.SDDV_ID AS id,
           d.DV_TEN AS itemName,
           p.TN_TEN AS petName,
           DATE_FORMAT(s.SDDV_NGAYSUDUNG, '%d/%m/%Y • %H:%i') AS dateText,
           NULL AS endDateText,
           s.SDDV_THANHTIEN AS amount,
           s.SDDV_TRANGTHAI_DAT AS bookingStatus,
           s.SDDV_PHUONGTHUCTT AS paymentMethod,
           s.SDDV_THANHTOAN AS paymentStatus,
           s.SDDV_NGAYDAT AS createdAt
         FROM SU_DUNG_DICH_VU s
         JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
         JOIN DICH_VU d ON d.DV_ID = s.DV_ID
         WHERE p.KH_ID = ?

         UNION ALL

         SELECT
           'room' AS kind,
           s.SDP_ID AS id,
           r.PHONG_TEN AS itemName,
           p.TN_TEN AS petName,
           DATE_FORMAT(s.SDP_NGAYNHAN, '%d/%m/%Y') AS dateText,
           DATE_FORMAT(s.SDP_NGAYTRA, '%d/%m/%Y') AS endDateText,
           s.SDP_TONGTIEN AS amount,
           s.SDP_TRANGTHAI_DAT AS bookingStatus,
           s.SDP_PHUONGTHUCTT AS paymentMethod,
           s.SDP_THANHTOAN AS paymentStatus,
           s.SDP_NGAYDAT AS createdAt
         FROM SU_DUNG_PHONG s
         JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
         JOIN PHONG r ON r.PHONG_ID = s.PHONG_ID
         WHERE p.KH_ID = ?
       ) AS bookings
       ORDER BY createdAt DESC, id DESC`,
      [customerId, customerId],
    );

    const bookings = rows.map((item) => ({
      ...item,
      amountText: `${Number(item.amount || 0).toLocaleString("vi-VN")}đ`,
    }));

    res.render("client/pages/booking/history", {
      pageTitle: "Lịch sử giao dịch - PetCare",
      bookings,
      ...pageMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải lịch đặt:", error.message);
    req.flash("error", "Không thể tải lịch đặt.");
    res.redirect("/");
  }
};

async function checkout(req, res, config) {
  const id = positiveId(req.params.id);
  if (!id) {
    req.flash("error", "Mã lịch không hợp lệ.");
    return res.redirect("/booking/history");
  }

  try {
    const [rows] = await db.query(
      `SELECT b.${config.id} AS id, b.${config.amount} AS amount,
              b.${config.invoice} AS invoice, b.${config.bookingStatus} AS bookingStatus,
              b.${config.paymentMethod} AS paymentMethod,
              b.${config.paymentStatus} AS paymentStatus
       FROM ${config.table} b
       JOIN THU_NUOI p ON p.TN_ID = b.${config.petId}
       WHERE b.${config.id} = ? AND p.KH_ID = ?
       LIMIT 1`,
      [id, req.authUser.KH_ID],
    );

    const booking = rows[0];
    if (
      !booking ||
      booking.bookingStatus !== "DaXacNhan" ||
      booking.paymentMethod !== "SePay"
    ) {
      req.flash("error", "Lịch này chưa thể thanh toán qua SePay.");
      return res.redirect("/booking/history");
    }

    if (booking.paymentStatus === "DaThanhToan") {
      req.flash("success", "Lịch này đã được thanh toán.");
      return res.redirect("/booking/history");
    }

    const invoice = booking.invoice || `${config.prefix}${booking.id}`;
    if (!booking.invoice) {
      await db.query(
        `UPDATE ${config.table}
         SET ${config.invoice} = ?
         WHERE ${config.id} = ? AND ${config.invoice} IS NULL`,
        [invoice, id],
      );
    }

    const fields = sepay.createCheckoutFields({
      amount: booking.amount,
      invoice,
      description: `PetCare ${config.prefix} ${booking.id}`,
      customerId: req.authUser.KH_ID,
    });

    res.render("client/pages/booking/sepay-checkout", {
      pageTitle: "Thanh toán trực tuyến SePay",
      action:
        process.env.SEPAY_CHECKOUT_URL ||
        "https://pay-sandbox.sepay.vn/v1/checkout/init",
      fields,
    });
  } catch (error) {
    console.error("Lỗi tạo form SePay:", error.message);
    req.flash("error", "Không thể bắt đầu thanh toán. Vui lòng thử lại.");
    res.redirect("/booking/history");
  }
}

module.exports.payService = (req, res) =>
  checkout(req, res, SERVICE_STATUS);

module.exports.payRoom = (req, res) =>
  checkout(req, res, ROOM_STATUS);

async function cancelBooking(req, res, config) {
  const id = positiveId(req.params.id);
  if (!id) {
    req.flash("error", "Mã giao dịch không hợp lệ.");
    return res.redirect("/booking/history");
  }

  try {
    const [existingRows] = await db.query(
      `SELECT b.${config.paymentStatus} AS paymentStatus
       FROM ${config.table} b
       JOIN THU_NUOI p ON p.TN_ID = b.${config.petId}
       WHERE b.${config.id} = ?
         AND p.KH_ID = ?
         AND COALESCE(b.${config.bookingStatus}, 'ChoXacNhan') IN ('ChoXacNhan', 'DaXacNhan')
       LIMIT 1`,
      [id, req.authUser.KH_ID],
    );

    if (!existingRows.length) {
      req.flash(
        "error",
        "Không thể hủy giao dịch này (đã hoàn thành hoặc đã kết thúc).",
      );
      return res.redirect("/booking/history");
    }

    const [result] = await db.query(
      `UPDATE ${config.table} b
       JOIN THU_NUOI p ON p.TN_ID = b.${config.petId}
       SET b.${config.bookingStatus} = 'DaHuy'
       WHERE b.${config.id} = ?
         AND p.KH_ID = ?
         AND COALESCE(b.${config.bookingStatus}, 'ChoXacNhan') IN ('ChoXacNhan', 'DaXacNhan')`,
      [id, req.authUser.KH_ID],
    );

    if (result.affectedRows > 0) {
      const wasPaid = existingRows[0].paymentStatus === "DaThanhToan";
      req.flash(
        "success",
        wasPaid
          ? "Đã hủy giao dịch. Bạn có thể bấm Yêu cầu hoàn tiền bên dưới."
          : "Đã hủy giao dịch thành công.",
      );
    } else {
      req.flash("error", "Không thể hủy giao dịch này.");
    }
    return res.redirect("/booking/history");
  } catch (error) {
    console.error("Lỗi hủy giao dịch:", error.message);
    req.flash("error", "Không thể hủy giao dịch. Vui lòng thử lại.");
    return res.redirect("/booking/history");
  }
}

async function requestRefund(req, res, config) {
  const id = positiveId(req.params.id);
  if (!id) {
    req.flash("error", "Mã giao dịch không hợp lệ.");
    return res.redirect("/booking/history");
  }

  try {
    const [result] = await db.query(
      `UPDATE ${config.table} b
       JOIN THU_NUOI p ON p.TN_ID = b.${config.petId}
       SET b.${config.paymentStatus} = 'ChoHoanTien'
       WHERE b.${config.id} = ?
         AND p.KH_ID = ?
         AND b.${config.bookingStatus} = 'DaHuy'
         AND b.${config.paymentStatus} = 'DaThanhToan'`,
      [id, req.authUser.KH_ID],
    );

    if (result.affectedRows > 0) {
      req.flash(
        "success",
        "Đã gửi yêu cầu hoàn tiền. Vui lòng chờ nhân viên xử lý.",
      );
    } else {
      req.flash(
        "error",
        "Giao dịch chưa đủ điều kiện yêu cầu hoàn tiền.",
      );
    }
    return res.redirect("/booking/history");
  } catch (error) {
    console.error("Lỗi yêu cầu hoàn tiền:", error.message);
    req.flash("error", "Không thể gửi yêu cầu hoàn tiền. Vui lòng thử lại.");
    return res.redirect("/booking/history");
  }
}

module.exports.cancelService = (req, res) =>
  cancelBooking(req, res, SERVICE_STATUS);

module.exports.cancelRoom = (req, res) =>
  cancelBooking(req, res, ROOM_STATUS);

module.exports.refundService = (req, res) =>
  requestRefund(req, res, SERVICE_STATUS);

module.exports.refundRoom = (req, res) =>
  requestRefund(req, res, ROOM_STATUS);

module.exports.paymentResult = (req, res) => {
  const result = ["success", "error", "cancel"].includes(req.query.result)
    ? req.query.result
    : "unknown";

  res.render("client/pages/booking/payment-result", {
    pageTitle: "Kết quả thanh toán",
    result,
  });
};

function hasValidIpnSecret(req) {
  const expected = Buffer.from(String(process.env.SEPAY_IPN_SECRET || ""));
  const received = Buffer.from(String(req.get("X-Secret-Key") || ""));

  return (
    expected.length > 0 &&
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

async function markPaidByInvoice(config, invoice, amount) {
  const [rows] = await db.query(
    `SELECT b.${config.id} AS id, b.${config.amount} AS amount, p.KH_ID AS customerId
     FROM ${config.table} b
     JOIN THU_NUOI p ON p.TN_ID = b.${config.petId}
     WHERE b.${config.invoice} = ?
       AND b.${config.bookingStatus} = 'DaXacNhan'
       AND b.${config.paymentMethod} = 'SePay'
       AND b.${config.paymentStatus} = 'ChuaThanhToan'
     LIMIT 1`,
    [invoice],
  );

  if (!rows.length) {
    const [cancelledRows] = await db.query(
      `SELECT ${config.id} AS id
       FROM ${config.table}
       WHERE ${config.invoice} = ? AND ${config.bookingStatus} = 'DaHuy'
       LIMIT 1`,
      [invoice],
    );
    if (cancelledRows.length) {
      console.warn(
        `SePay IPN: nhận tiền cho đơn đã hủy ${invoice} — cần kiểm tra hoàn tiền cho khách.`,
      );
    }
    return;
  }

  const expectedCents = Math.round(Number(rows[0].amount) * 100);
  const receivedCents = Math.round(Number(amount) * 100);
  if (expectedCents !== receivedCents) {
    console.error("SePay IPN: số tiền không khớp với lịch", invoice);
    return;
  }

  const [updateResult] = await db.query(
    `UPDATE ${config.table}
     SET ${config.paymentStatus} = 'DaThanhToan'
     WHERE ${config.id} = ?
       AND ${config.invoice} = ?
       AND ${config.paymentStatus} = 'ChuaThanhToan'`,
    [rows[0].id, invoice],
  );

  if (updateResult.affectedRows > 0) {
    await HOA_DON.INSERT({
      KH_ID: rows[0].customerId,
      NV_ID: null,
      HD_LOAI: config.prefix === "DV" ? "service" : "room",
      HD_MA_LICH: rows[0].id,
      HD_PHUONGTHUCTT: "SePay",
      HD_TONGTIEN: rows[0].amount,
    });
  }
}

module.exports.sepayIpn = async (req, res) => {
  if (!hasValidIpnSecret(req)) {
    return res.status(401).json({ error: "IPN secret không hợp lệ." });
  }

  const data = req.body || {};
  if (data.notification_type !== "ORDER_PAID") {
    return res.status(200).json({ received: true });
  }

  const order = data.order || {};
  const transaction = data.transaction || {};
  const invoice = String(order.order_invoice_number || "");

  if (
    order.order_status !== "CAPTURED" ||
    transaction.transaction_status !== "APPROVED" ||
    order.order_currency !== "VND" ||
    !invoice
  ) {
    return res.status(200).json({ received: true });
  }

  try {
    if (/^DV[1-9]\d*$/.test(invoice)) {
      await markPaidByInvoice(SERVICE_STATUS, invoice, order.order_amount);
    } else if (/^PH[1-9]\d*$/.test(invoice)) {
      await markPaidByInvoice(ROOM_STATUS, invoice, order.order_amount);
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Lỗi xử lý SePay IPN:", error.message);
    return res.status(500).json({ error: "Không xử lý được IPN." });
  }
};