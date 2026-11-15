const db = require("../../config/database");
const KhachHang = require("../../models/KHACH_HANG.model");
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

module.exports.info = async (req, res) => {
  try {
    const user = req.authUser;
    const [petRows] = await db.query(
      `SELECT t.TN_ID, t.TN_TEN, t.TN_TUOI, t.TN_CANNANG, t.TN_GHICHU,
              g.GIONG_TEN, g.GIONG_LOAI
       FROM THU_NUOI t
       LEFT JOIN GIONG g ON g.GIONG_ID = t.GIONG_ID
       WHERE t.KH_ID = ?
       ORDER BY t.TN_ID DESC`,
      [user.KH_ID],
    );

    const pets = petRows.map((pet) => ({
      id: pet.TN_ID,
      name: pet.TN_TEN,
      age: pet.TN_TUOI,
      weight: pet.TN_CANNANG,
      note: pet.TN_GHICHU || "",
      breed: pet.GIONG_TEN || "",
      species: pet.GIONG_LOAI || "",
    }));

    res.render("client/pages/user/info", {
      pageTitle: "Thông tin tài khoản - PetCare",
      user: {
        fullName: user.KH_HOTEN,
        email: user.KH_EMAIL,
        phone: user.KH_SDT,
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

module.exports.addPet = async (req, res) => {
  const name = String(req.body.name || "").trim();
  const species = String(req.body.species || "").trim();
  const breed = String(req.body.breed || "").trim();
  const rawAge = String(req.body.age || "").trim();
  const rawWeight = String(req.body.weight || "").trim();
  const note = String(req.body.note || "").trim();

  if (!name || name.length > 255) {
    req.flash("error", "Vui lòng nhập tên thú cưng hợp lệ.");
    return res.redirect("/user/info");
  }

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

  try {
    let breedId = null;
    if (species || breed) {
      breedId = await findOrCreateBreed(species, breed);
    }

    await db.query(
      `INSERT INTO THU_NUOI (TN_TEN, TN_TUOI, TN_CANNANG, KH_ID, GIONG_ID, TN_GHICHU)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, age, weight, req.authUser.KH_ID, breedId, note || null],
    );

    req.flash("success", `Đã thêm thú cưng "${name}" thành công.`);
    return res.redirect("/user/info");
  } catch (error) {
    console.error("Lỗi thêm thú cưng:", error.message);
    req.flash("error", "Không thể thêm thú cưng. Vui lòng thử lại.");
    return res.redirect("/user/info");
  }
};

module.exports.deletePet = async (req, res) => {
  const petId = Number(req.params.id);
  if (!Number.isInteger(petId) || petId <= 0) {
    req.flash("error", "Mã thú cưng không hợp lệ.");
    return res.redirect("/user/info");
  }

  try {
    const [petRows] = await db.query(
      "SELECT TN_ID, TN_TEN FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?",
      [petId, req.authUser.KH_ID],
    );

    if (!petRows.length) {
      req.flash("error", "Không tìm thấy thú cưng trong tài khoản của bạn.");
      return res.redirect("/user/info");
    }

    const [serviceUsage] = await db.query(
      "SELECT COUNT(*) AS total FROM SU_DUNG_DICH_VU WHERE TN_ID = ?",
      [petId],
    );
    const [roomUsage] = await db.query(
      "SELECT COUNT(*) AS total FROM SU_DUNG_PHONG WHERE TN_ID = ?",
      [petId],
    );

    if (
      Number(serviceUsage[0]?.total || 0) > 0 ||
      Number(roomUsage[0]?.total || 0) > 0
    ) {
      req.flash(
        "error",
        "Không thể xóa thú cưng đã có lịch sử đặt dịch vụ hoặc phòng lưu trú.",
      );
      return res.redirect("/user/info");
    }

    await db.query("DELETE FROM THU_NUOI WHERE TN_ID = ? AND KH_ID = ?", [
      petId,
      req.authUser.KH_ID,
    ]);

    req.flash("success", `Đã xóa thú cưng "${petRows[0].TN_TEN}".`);
    return res.redirect("/user/info");
  } catch (error) {
    console.error("Lỗi xóa thú cưng:", error.message);
    req.flash("error", "Không thể xóa thú cưng.");
    return res.redirect("/user/info");
  }
};

module.exports.edit = (req, res) =>
  render(req, res, "Chỉnh sửa thông tin - PetCare", "client/pages/user/edit", {
    user: req.authUser,
  });

module.exports.editPost = async (req, res) => {
  const fullName = String(req.body.fullName || "").trim();
  const phone = String(req.body.phone || "").trim();

  if (!fullName || fullName.length > 255) {
    req.flash("error", "Vui lòng nhập họ tên hợp lệ.");
    return res.redirect("/user/edit");
  }

  try {
    await KhachHang.UPDATE_PROFILE(req.authUser.KH_ID, { fullName, phone });
    req.session.auth.fullName = fullName;
    req.flash("success", "Cập nhật thông tin thành công.");
    return res.redirect("/user/info");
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
