const db = require("../../config/database");
const KhachHang = require("../../models/KHACH_HANG.model");
const THU_NUOI = require("../../models/THU_NUOI.model");
const keycloak = require("../../server/keycloak.server");

function render(req, res, pageTitle, view, extra) {
  res.render(
    view,
    Object.assign(
      {
        pageTitle,
        errorMessage: req.flash("error")[0] || "",
        successMessage: req.flash("success")[0] || "",
      },
      extra || {},
    ),
  );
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

module.exports.detail = async (req, res) => {
  try {
    const user = req.authUser;
    const petRows = await THU_NUOI.SELECT_BY_KH(user.KH_ID);

    const pets = petRows.map((pet) => ({
      id: pet.TN_ID,
      name: pet.TN_TEN,
      age: pet.TN_TUOI,
      weight: pet.TN_CANNANG,
      note: pet.TN_GHICHU || "",
      breed: pet.GIONG_TEN || "",
      species: pet.GIONG_LOAI || "",
    }));

    res.render("client/pages/user/detail", {
      pageTitle: "Thông tin tài khoản - PetCare",
      user: {
        fullName: user.KH_HOTEN,
        email: user.KH_EMAIL,
        gender: user.KH_GIOITINH || "",
        phone: user.KH_SDT || "",
        cccd: user.KH_CCCD || "",
        address: user.KH_DIACHI || "",
        status: user.KH_TRANGTHAI || "active",
        createdAt: formatDate(user.KH_NGAYTAO),
      },
      pets,
      successMessage: req.flash("success")[0] || "",
      errorMessage: req.flash("error")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải thông tin tài khoản:", error.message);
    res.redirect("/");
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

module.exports.addPet = async (req, res) => {
  const { name, species, breed, age, weight, note } = parsePetPayload(req.body);

  if (!name || name.length > 255) {
    req.flash("error", "Vui lòng nhập tên thú cưng hợp lệ.");
    return res.redirect("/user/detail#pets");
  }

  try {
    const breedId =
      species || breed ? await findOrCreateBreed(species, breed) : null;

    await THU_NUOI.INSERT({
      TN_TEN: name,
      TN_TUOI: age,
      TN_CANNANG: weight,
      KH_ID: req.authUser.KH_ID,
      GIONG_ID: breedId,
      TN_GHICHU: note,
    });

    req.flash("success", `Đã thêm thú cưng "${name}" thành công.`);
    return res.redirect("/user/detail#pets");
  } catch (error) {
    console.error("Lỗi thêm thú cưng:", error.message);
    req.flash("error", "Không thể thêm thú cưng. Vui lòng thử lại.");
    return res.redirect("/user/detail#pets");
  }
};

module.exports.editPet = async (req, res) => {
  const petId = Number(req.params.id);
  const { name, species, breed, age, weight, note } = parsePetPayload(req.body);

  if (!Number.isInteger(petId) || petId <= 0 || !name || name.length > 255) {
    req.flash("error", "Thông tin thú cưng không hợp lệ.");
    return res.redirect("/user/detail#pets");
  }

  try {
    const [petRows] = await db.query(
      "SELECT TN_ID FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?",
      [petId, req.authUser.KH_ID],
    );

    if (!petRows.length) {
      req.flash("error", "Không tìm thấy thú cưng trong tài khoản của bạn.");
      return res.redirect("/user/detail#pets");
    }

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
    return res.redirect("/user/detail#pets");
  } catch (error) {
    console.error("Lỗi cập nhật thú cưng:", error.message);
    req.flash("error", "Không thể cập nhật thú cưng.");
    return res.redirect("/user/detail#pets");
  }
};

module.exports.deletePet = async (req, res) => {
  const petId = Number(req.params.id);
  if (!Number.isInteger(petId) || petId <= 0) {
    req.flash("error", "Mã thú cưng không hợp lệ.");
    return res.redirect("/user/detail#pets");
  }

  try {
    const [petRows] = await db.query(
      "SELECT TN_ID, TN_TEN FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?",
      [petId, req.authUser.KH_ID],
    );

    if (!petRows.length) {
      req.flash("error", "Không tìm thấy thú cưng trong tài khoản của bạn.");
      return res.redirect("/user/detail#pets");
    }

    const usageTotal = await THU_NUOI.COUNT_USAGE(petId);
    if (usageTotal > 0) {
      req.flash(
        "error",
        "Không thể xóa thú cưng đã có lịch sử đặt dịch vụ hoặc phòng lưu trú.",
      );
      return res.redirect("/user/detail#pets");
    }

    await db.query("DELETE FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?", [
      petId,
      req.authUser.KH_ID,
    ]);

    req.flash("success", `Đã xóa thú cưng "${petRows[0].TN_TEN}".`);
    return res.redirect("/user/detail#pets");
  } catch (error) {
    console.error("Lỗi xóa thú cưng:", error.message);
    req.flash("error", "Không thể xóa thú cưng.");
    return res.redirect("/user/detail#pets");
  }
};

module.exports.edit = (req, res) =>
  render(req, res, "Chỉnh sửa thông tin - PetCare", "client/pages/user/edit", {
    user: req.authUser,
  });

module.exports.editPost = async (req, res) => {
  const customerId = req.authUser.KH_ID;
  const fullName = String(req.body.fullName || "").trim();
  const rawGender = String(req.body.gender || "").trim();
  const gender = ["", "Nam", "Nữ", "Khác"].includes(rawGender) ? rawGender : "";
  const phone = String(req.body.phone || "").trim();
  const cccd = String(req.body.cccd || "").trim();
  const address = String(req.body.address || "").trim();

  if (!fullName || fullName.length > 255) {
    req.flash("error", "Vui lòng nhập họ tên hợp lệ.");
    return res.redirect("/user/edit");
  }

  try {
    if (phone) {
      const dupPhone = await KhachHang.findDuplicationUpdate(
        "KH_SDT",
        phone,
        customerId,
      );
      if (dupPhone.length) {
        req.flash("error", "Số điện thoại đã được sử dụng bởi tài khoản khác.");
        return res.redirect("/user/edit");
      }
    }

    if (cccd) {
      const dupCccd = await KhachHang.findDuplicationUpdate(
        "KH_CCCD",
        cccd,
        customerId,
      );
      if (dupCccd.length) {
        req.flash("error", "Số CCCD đã được sử dụng bởi tài khoản khác.");
        return res.redirect("/user/edit");
      }
    }

    await KhachHang.UPDATE_PROFILE(customerId, {
      fullName,
      gender,
      phone,
      cccd,
      address,
    });
    req.session.auth.fullName = fullName;
    req.flash("success", "Cập nhật thông tin thành công.");
    return res.redirect("/user/detail");
  } catch (error) {
    console.error("Lỗi cập nhật hồ sơ:", error.message);
    req.flash("error", "Không thể cập nhật thông tin.");
    return res.redirect("/user/edit");
  }
};

module.exports.resetPassword = (req, res) =>
  render(req, res, "Đổi mật khẩu - PetCare", "client/pages/user/resetPassword");

module.exports.resetPasswordPost = async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  const confirmPassword = String(req.body.confirmPassword || "");
  const user = req.authUser;

  if (newPassword.length < 8 || newPassword !== confirmPassword) {
    req.flash("error", "Mật khẩu mới cần ít nhất 8 ký tự và hai ô phải khớp.");
    return res.redirect("/user/reset-password");
  }

  try {
    const tokens = await keycloak.login(user.KH_EMAIL, currentPassword);
    const tokenInfo = await keycloak.statusToken(tokens.access_token);
    if (!tokenInfo.active || tokenInfo.sub !== user.KH_KEYCLOAK) {
      req.flash("error", "Mật khẩu hiện tại không đúng.");
      return res.redirect("/user/reset-password");
    }

    await keycloak.resetPassword(user.KH_KEYCLOAK, newPassword);
    await keycloak
      .logoutUserSessions(user.KH_KEYCLOAK)
      .catch((error) =>
        console.error(
          "Không thể kết thúc các phiên Keycloak cũ:",
          error.message,
        ),
      );
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.redirect("/auth/signin");
    });
  } catch (error) {
    console.error("Lỗi đổi mật khẩu:", error.message);
    req.flash(
      "error",
      "Không thể đổi mật khẩu. Hãy kiểm tra mật khẩu hiện tại.",
    );
    return res.redirect("/user/reset-password");
  }
};
