const db = require("../../config/database");

module.exports.DICH_VU = async () => {
  let q = `
  CREATE TABLE IF NOT EXISTS dich_vu (
    DV_ID INT AUTO_INCREMENT PRIMARY KEY,
    DV_TEN VARCHAR(255) NOT NULL,
    DV_GIA DECIMAL(10, 2) NOT NULL,
    DV_MOTA LONGTEXT,
    DV_TRANGTHAI VARCHAR(50) DEFAULT 'active'
  )
  `;
  try {
    await db.query(q);
    console.log("Tao bang dich_vu thanh cong");
  } catch (error) {
    console.log("Tao bang dich_vu that bai", error);
  }
};

module.exports.index = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM DICH_VU WHERE DV_TRANGTHAI = 'active' ORDER BY DV_ID DESC",
    );

    const services = rows.map((item) => ({
      id: item.DV_ID,
      title: item.DV_TEN,
      price: Number(item.DV_GIA || 0).toLocaleString("vi-VN") + " VND / lượt",
      category: item.DV_MOTA,
      location: "Chi nhánh Ninh Kiều, Cần Thơ",
      thumbnail: item.DV_ANH || "/image/thumbnail.jpg",
    }));

    res.render("client/pages/services/index", {
      pageTitle: "Danh sách Dịch vụ - PetCare",
      services: services,
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  } catch (error) {
    console.log(error);
    res.redirect("/");
  }
};

module.exports.detail = async (req, res) => {
  try {
    const serviceId = Number(req.params.id);
    if (!Number.isInteger(serviceId) || serviceId <= 0) {
      req.flash("error", "Mã dịch vụ không hợp lệ.");
      return res.redirect("/services");
    }

    const [rows] = await db.query(
      "SELECT * FROM DICH_VU WHERE DV_ID = ? AND DV_TRANGTHAI = 'active'",
      [serviceId],
    );

    if (!rows.length) {
      req.flash("error", "Dịch vụ không tồn tại hoặc đã dừng hoạt động.");
      return res.redirect("/services");
    }

    const item = rows[0];
    const service = {
      id: item.DV_ID,
      title: item.DV_TEN,
      price: Number(item.DV_GIA || 0).toLocaleString("vi-VN") + " VND / lượt",
      description: item.DV_MOTA || "Chưa có mô tả chi tiết cho dịch vụ này.",
      location: "Chi nhánh Ninh Kiều, Cần Thơ",
      thumbnail: item.DV_ANH || "/image/thumbnail.jpg",
    };

    res.render("client/pages/services/detail", {
      pageTitle: `${service.title} - PetCare`,
      service,
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải chi tiết dịch vụ:", error.message);
    req.flash("error", "Không thể tải chi tiết dịch vụ.");
    res.redirect("/services");
  }
};
