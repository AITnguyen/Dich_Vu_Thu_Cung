const db = require("../../config/database");
const KHACH_HANG = require("../../models/KHACH_HANG.model");
const THU_NUOI = require("../../models/THU_NUOI.model");
const keycloak = require("../../server/keycloak.server");

const PAGE_SIZE = 5;

function getFlashMessages(req) {
  return {
    successMessage: req.flash("success")[0] || "",
    errorMessage: req.flash("error")[0] || "",
  };
}

function canManage(req) {
  return Boolean(req.authUser && req.authUser.isHighestAdmin);
}

function formatDate(value) {
  if (!value) return "Chưa cập nhật";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return [
    String(d.getDate()).padStart(2, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    d.getFullYear(),
  ].join("/");
}

async function findOrCreateBreed(species, breedName) {
  const cleanSpecies = String(species || "").trim() || "Thú cưng";
  const cleanBreed = String(breedName || "").trim() || cleanSpecies;

  const [existing] = await db.query(
    `SELECT GIONG_ID
     FROM GIONG
     WHERE GIONG_LOAI = ? AND GIONG_TEN = ?
     LIMIT 1`,
    [cleanSpecies, cleanBreed],
  );

  if (existing.length) {
    return existing[0].GIONG_ID;
  }

  const [inserted] = await db.query(
    `INSERT INTO GIONG (GIONG_TEN, GIONG_LOAI)
     VALUES (?, ?)`,
    [cleanBreed, cleanSpecies],
  );

  return inserted.insertId || null;
}

// [GET] /admin/pets
module.exports.index = async (req, res) => {
  try {
    const allowedStatuses = ["active", "inactive"];
    const currentStatus = allowedStatuses.includes(req.query.status)
      ? req.query.status
      : "";
    const search = String(req.query.search || "").trim();

    const find = {};
    if (search) find.search = search;
    if (currentStatus) find.status = currentStatus;

    const countRows = await KHACH_HANG.COUNT(find);
    const totalRecords = Number(countRows[0]?.total || 0);
    const totalPage = Math.max(1, Math.ceil(totalRecords / PAGE_SIZE));

    const requestedPage = Number.parseInt(req.query.page, 10);
    let currentPage =
      Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    currentPage = Math.min(currentPage, totalPage);
    const offset = (currentPage - 1) * PAGE_SIZE;

    const rows = await KHACH_HANG.SELECT(find, { limit: PAGE_SIZE, offset });

    const customers = rows.map((item) => ({
      id: item.KH_ID,
      fullName: item.KH_HOTEN,
      email: item.KH_EMAIL,
      phone: item.KH_SDT || "Chưa cập nhật",
      cccd: item.KH_CCCD || "—",
      status: item.KH_TRANGTHAI || "active",
      petCount: Number(item.petCount || 0),
    }));

    const filterStatus = [
      { name: "Tất cả", value: "", selected: currentStatus === "" },
      {
        name: "Hoạt động",
        value: "active",
        selected: currentStatus === "active",
      },
      {
        name: "Đã khóa",
        value: "inactive",
        selected: currentStatus === "inactive",
      },
    ];

    res.render("admin/pages/pets/index", {
      pageTitle: "Quản lý Thú cưng & Khách hàng",
      path: "/pets",
      customers,
      search,
      filterStatus,
      pagination: { currentPage, totalPage },
      canManage: canManage(req),
      ...getFlashMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải danh sách khách hàng:", error.message);
    res.redirect("/admin/dashboard");
  }
};

// [GET] /admin/pets/detail/:id
module.exports.detail = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    req.flash("error", "Mã khách hàng không hợp lệ.");
    return res.redirect("/admin/pets");
  }

  try {
    const customerRows = await KHACH_HANG.findByID(id);
    if (!customerRows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    const petRows = await THU_NUOI.SELECT_BY_KH(id);
    const pets = petRows.map((pet) => ({
      id: pet.TN_ID,
      name: pet.TN_TEN,
      species: pet.GIONG_LOAI || "",
      breed: pet.GIONG_TEN || "",
      age: pet.TN_TUOI,
      weight: pet.TN_CANNANG,
      note: pet.TN_GHICHU || "",
    }));

    const [bookingRows] = await db.query(
      `SELECT * FROM (
         SELECT
           'services' AS type,
           s.SDDV_ID AS id,
           p.TN_TEN AS petName,
           d.DV_TEN AS itemName,
           DATE_FORMAT(s.SDDV_NGAYSUDUNG, '%d/%m/%Y %H:%i') AS dateText,
           s.SDDV_THANHTIEN AS amount,
           s.SDDV_TRANGTHAI_DAT AS bookingStatus,
           s.SDDV_THANHTOAN AS paymentStatus,
           s.SDDV_NGAYSUDUNG AS sortDate
         FROM SU_DUNG_DICH_VU s
         JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
         JOIN DICH_VU d ON d.DV_ID = s.DV_ID
         WHERE p.KH_ID = ?

         UNION ALL

         SELECT
           'rooms' AS type,
           s.SDP_ID AS id,
           p.TN_TEN AS petName,
           r.PHONG_TEN AS itemName,
           CONCAT(DATE_FORMAT(s.SDP_NGAYNHAN, '%d/%m/%Y'), ' - ', DATE_FORMAT(s.SDP_NGAYTRA, '%d/%m/%Y')) AS dateText,
           s.SDP_TONGTIEN AS amount,
           s.SDP_TRANGTHAI_DAT AS bookingStatus,
           s.SDP_THANHTOAN AS paymentStatus,
           s.SDP_NGAYNHAN AS sortDate
         FROM SU_DUNG_PHONG s
         JOIN THU_NUOI p ON p.TN_ID = s.TN_ID
         JOIN PHONG r ON r.PHONG_ID = s.PHONG_ID
         WHERE p.KH_ID = ?
       ) AS history
       ORDER BY sortDate DESC`,
      [id, id],
    );

    const bookings = bookingRows.map((b) => ({
      ...b,
      amountText: `${Number(b.amount || 0).toLocaleString("vi-VN")}đ`,
    }));

    res.render("admin/pages/pets/detail", {
      pageTitle: `Chi tiết khách hàng: ${customerRows[0].KH_HOTEN}`,
      path: "/pets",
      customer: {
        ...customerRows[0],
        createdAt: formatDate(customerRows[0].KH_NGAYTAO),
      },
      pets,
      bookings,
      canManage: canManage(req),
      ...getFlashMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải chi tiết khách hàng:", error.message);
    req.flash("error", "Không thể tải chi tiết khách hàng.");
    res.redirect("/admin/pets");
  }
};

// [POST] /admin/pets/status/:id
module.exports.toggleStatus = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để thực hiện thao tác này.");
    return res.redirect("/admin/pets");
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    req.flash("error", "Mã khách hàng không hợp lệ.");
    return res.redirect("/admin/pets");
  }

  try {
    const rows = await KHACH_HANG.findByID(id);
    if (!rows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    const nextStatus = rows[0].KH_TRANGTHAI === "active" ? "inactive" : "active";
    if (rows[0].KH_KEYCLOAK) {
      await keycloak
        .changeStatus(rows[0].KH_KEYCLOAK, nextStatus === "active")
        .catch((err) =>
          console.error("Không thể đồng bộ trạng thái Keycloak:", err.message),
        );
    }

    await KHACH_HANG.CHANGE_STATUS(id, nextStatus);

    req.flash(
      "success",
      nextStatus === "active"
        ? "Đã mở khóa tài khoản khách hàng."
        : "Đã khóa tài khoản khách hàng.",
    );
    return res.redirect(req.get("Referrer") || "/admin/pets");
  } catch (error) {
    console.error("Lỗi đổi trạng thái khách hàng:", error.message);
    req.flash("error", "Không thể cập nhật trạng thái khách hàng.");
    return res.redirect("/admin/pets");
  }
};

// [GET] /admin/pets/edit/:id
module.exports.edit = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để chỉnh sửa khách hàng.");
    return res.redirect("/admin/pets");
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    req.flash("error", "Mã khách hàng không hợp lệ.");
    return res.redirect("/admin/pets");
  }

  try {
    const rows = await KHACH_HANG.findByID(id);
    if (!rows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    res.render("admin/pages/pets/edit", {
      pageTitle: `Sửa khách hàng: ${rows[0].KH_HOTEN}`,
      path: "/pets",
      customer: rows[0],
      ...getFlashMessages(req),
    });
  } catch (error) {
    console.error("Lỗi tải form sửa khách hàng:", error.message);
    req.flash("error", "Không thể tải thông tin khách hàng.");
    res.redirect("/admin/pets");
  }
};

// [POST] /admin/pets/edit/:id
module.exports.editPost = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để chỉnh sửa khách hàng.");
    return res.redirect("/admin/pets");
  }

  const id = Number(req.params.id);
  const fullName = String(req.body.fullName || "").trim();
  const rawGender = String(req.body.gender || "").trim();
  const gender = ["", "Nam", "Nữ", "Khác"].includes(rawGender) ? rawGender : "";
  const phone = String(req.body.phone || "").trim();
  const cccd = String(req.body.cccd || "").trim();
  const address = String(req.body.address || "").trim();
  const status = ["active", "inactive"].includes(req.body.status)
    ? req.body.status
    : "active";

  if (!Number.isInteger(id) || id <= 0 || !fullName) {
    req.flash("error", "Vui lòng nhập họ tên khách hàng hợp lệ.");
    return res.redirect(`/admin/pets/edit/${id}`);
  }

  try {
    const customerRows = await KHACH_HANG.findByID(id);
    if (!customerRows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    if (phone) {
      const dupPhone = await KHACH_HANG.findDuplicationUpdate("KH_SDT", phone, id);
      if (dupPhone.length) {
        req.flash("error", "Số điện thoại đã được sử dụng bởi khách hàng khác.");
        return res.redirect(`/admin/pets/edit/${id}`);
      }
    }

    if (cccd) {
      const dupCccd = await KHACH_HANG.findDuplicationUpdate("KH_CCCD", cccd, id);
      if (dupCccd.length) {
        req.flash("error", "Số CCCD đã được sử dụng bởi khách hàng khác.");
        return res.redirect(`/admin/pets/edit/${id}`);
      }
    }

    const keycloakId = customerRows[0].KH_KEYCLOAK;
    if (customerRows[0].KH_TRANGTHAI !== status && keycloakId) {
      await keycloak
        .changeStatus(keycloakId, status === "active")
        .catch((err) =>
          console.error("Không thể đồng bộ trạng thái Keycloak:", err.message),
        );
    }

    await KHACH_HANG.UPDATE(id, {
      KH_HOTEN: fullName,
      KH_GIOITINH: gender,
      KH_SDT: phone,
      KH_CCCD: cccd,
      KH_DIACHI: address,
      KH_TRANGTHAI: status,
    });

    req.flash("success", "Cập nhật thông tin khách hàng thành công.");
    return res.redirect(`/admin/pets/detail/${id}`);
  } catch (error) {
    console.error("Lỗi cập nhật khách hàng:", error.message);
    req.flash("error", "Không thể cập nhật thông tin khách hàng.");
    return res.redirect(`/admin/pets/edit/${id}`);
  }
};

// [POST] /admin/pets/delete/:id
module.exports.deleteCustomer = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để xóa khách hàng.");
    return res.redirect("/admin/pets");
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    req.flash("error", "Mã khách hàng không hợp lệ.");
    return res.redirect("/admin/pets");
  }

  try {
    const customerRows = await KHACH_HANG.findByID(id);
    if (!customerRows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    const [usageRows] = await db.query(
      `SELECT
        (SELECT COUNT(*) FROM SU_DUNG_DICH_VU s JOIN THU_NUOI t ON t.TN_ID = s.TN_ID WHERE t.KH_ID = ?) +
        (SELECT COUNT(*) FROM SU_DUNG_PHONG s JOIN THU_NUOI t ON t.TN_ID = s.TN_ID WHERE t.KH_ID = ?) AS total`,
      [id, id],
    );

    if (Number(usageRows[0]?.total || 0) > 0) {
      req.flash(
        "error",
        "Không thể xóa khách hàng đã có lịch sử đặt lịch. Hãy chuyển trạng thái sang Đã khóa.",
      );
      return res.redirect("/admin/pets");
    }

    if (customerRows[0].KH_KEYCLOAK) {
      await keycloak
        .deleteUser(customerRows[0].KH_KEYCLOAK)
        .catch((err) =>
          console.error("Không thể xóa user trên Keycloak:", err.message),
        );
    }

    await KHACH_HANG.DELETE_USER(id);
    req.flash("success", "Đã xóa khách hàng thành công.");
    return res.redirect("/admin/pets");
  } catch (error) {
    console.error("Lỗi xóa khách hàng:", error.message);
    req.flash("error", "Không thể xóa khách hàng.");
    return res.redirect("/admin/pets");
  }
};

function parsePetPayload(body) {
  const name = String(body.name || "").trim();
  const species = String(body.species || "").trim();
  const breed = String(body.breed || "").trim();
  const rawAge = String(body.age || "").trim();
  const rawWeight = String(body.weight || "").trim();
  const note = String(body.note || "").trim();

  const age =
    rawAge !== "" && Number.isInteger(Number(rawAge)) && Number(rawAge) >= 0
      ? Number(rawAge)
      : null;
  const weight =
    rawWeight !== "" &&
    Number.isFinite(Number(rawWeight)) &&
    Number(rawWeight) >= 0
      ? Number(rawWeight)
      : null;

  return { name, species, breed, age, weight, note };
}

// [POST] /admin/pets/pet-add/:customerId
module.exports.addPet = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để thêm thú cưng.");
    return res.redirect("/admin/pets");
  }

  const customerId = Number(req.params.customerId);
  const { name, species, breed, age, weight, note } = parsePetPayload(req.body);

  if (!Number.isInteger(customerId) || customerId <= 0 || !name) {
    req.flash("error", "Vui lòng nhập tên thú cưng hợp lệ.");
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  }

  try {
    const customerRows = await KHACH_HANG.findByID(customerId);
    if (!customerRows.length) {
      req.flash("error", "Không tìm thấy khách hàng.");
      return res.redirect("/admin/pets");
    }

    const breedId =
      species || breed ? await findOrCreateBreed(species, breed) : null;

    await THU_NUOI.INSERT({
      TN_TEN: name,
      TN_TUOI: age,
      TN_CANNANG: weight,
      KH_ID: customerId,
      GIONG_ID: breedId,
      TN_GHICHU: note,
    });

    req.flash("success", `Đã thêm thú cưng "${name}".`);
    return res.redirect(`/admin/pets/detail/${customerId}#pets`);
  } catch (error) {
    console.error("Lỗi thêm thú cưng:", error.message);
    req.flash("error", "Không thể thêm thú cưng.");
    return res.redirect(`/admin/pets/detail/${customerId}#pets`);
  }
};

// [POST] /admin/pets/pet-edit/:petId
module.exports.editPet = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để sửa thú cưng.");
    return res.redirect("/admin/pets");
  }

  const petId = Number(req.params.petId);
  const customerId = Number(req.body.customerId);
  const { name, species, breed, age, weight, note } = parsePetPayload(req.body);

  if (!Number.isInteger(petId) || petId <= 0 || !name) {
    req.flash("error", "Vui lòng nhập tên thú cưng hợp lệ.");
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  }

  try {
    const breedId =
      species || breed ? await findOrCreateBreed(species, breed) : null;

    await THU_NUOI.UPDATE(petId, {
      TN_TEN: name,
      TN_TUOI: age,
      TN_CANNANG: weight,
      GIONG_ID: breedId,
      TN_GHICHU: note,
    });

    req.flash("success", `Đã cập nhật thú cưng "${name}".`);
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  } catch (error) {
    console.error("Lỗi sửa thú cưng:", error.message);
    req.flash("error", "Không thể cập nhật thú cưng.");
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  }
};

// [POST] /admin/pets/pet-delete/:petId
module.exports.deletePet = async (req, res) => {
  if (!canManage(req)) {
    req.flash("error", "Tài khoản của bạn không đủ cấp độ để xóa thú cưng.");
    return res.redirect("/admin/pets");
  }

  const petId = Number(req.params.petId);
  const customerId = Number(req.body.customerId);

  try {
    const usageTotal = await THU_NUOI.COUNT_USAGE(petId);
    if (usageTotal > 0) {
      req.flash(
        "error",
        "Không thể xóa thú cưng đã có lịch sử đặt dịch vụ hoặc phòng lưu trú.",
      );
      return res.redirect(
        customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
      );
    }

    await THU_NUOI.DELETE(petId);
    req.flash("success", "Đã xóa thú cưng.");
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  } catch (error) {
    console.error("Lỗi xóa thú cưng:", error.message);
    req.flash("error", "Không thể xóa thú cưng.");
    return res.redirect(
      customerId ? `/admin/pets/detail/${customerId}#pets` : "/admin/pets",
    );
  }
};
