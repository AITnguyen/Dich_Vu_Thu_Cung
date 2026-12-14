// Hiển thị trang chủ và dịch vụ nổi bật phía Client
const db = require("../../config/database");

module.exports.index = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM DICH_VU WHERE DV_TRANGTHAI = 'active' ORDER BY DV_ID DESC LIMIT 3",
    );

    const services = rows.map((item) => ({
      id: item.DV_ID,
      title: item.DV_TEN,
      price: Number(item.DV_GIA || 0).toLocaleString("vi-VN") + " VND / lượt",
      category: (item.DV_MOTA || "").trim(),
      location: "Chi nhánh Ninh Kiều, Cần Thơ",
      thumbnail: item.DV_ANH || "/image/thumbnail.jpg",
    }));

    res.render("client/pages/home/index", {
      pageTitle: "Trang chủ - PetCare",
      services,
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  } catch (error) {
    console.error("Lỗi tải trang chủ:", error.message);
    res.render("client/pages/home/index", {
      pageTitle: "Trang chủ - PetCare",
      services: [],
      errorMessage: req.flash("error")[0] || "",
      successMessage: req.flash("success")[0] || "",
    });
  }
};
