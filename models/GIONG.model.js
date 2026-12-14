// Model bảng GIONG (giống loài thú cưng)
const db = require("../config/database");

module.exports.GIONG = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS GIONG (
      GIONG_ID INT AUTO_INCREMENT PRIMARY KEY,
      GIONG_TEN VARCHAR(120) NOT NULL,
      GIONG_LOAI VARCHAR(60) NOT NULL,
      UNIQUE KEY uq_giong_loai_ten (GIONG_LOAI, GIONG_TEN)
    )
  `;
  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng GIONG:", error.message);
  }
};
