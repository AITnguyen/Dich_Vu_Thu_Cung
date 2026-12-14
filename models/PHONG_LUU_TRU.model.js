// Model bảng PHONG (phòng lưu trú thú cưng)
const db = require("../config/database");

module.exports.PHONG_LUU_TRU = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS PHONG (
      PHONG_ID INT AUTO_INCREMENT PRIMARY KEY,
      PHONG_TEN VARCHAR(100) NOT NULL,
      PHONG_SL SMALLINT UNSIGNED NOT NULL CHECK (PHONG_SL > 0),
      PHONG_GIANGAY DECIMAL(12, 0) NOT NULL CHECK (PHONG_GIANGAY >= 0),
      PHONG_TRANGTHAI ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      PHONG_MOTA TEXT DEFAULT NULL,
      PHONG_ANH VARCHAR(500) DEFAULT NULL,
      PHONG_NGAYTAO DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_phong_status_id (PHONG_TRANGTHAI, PHONG_ID)
    )
  `;

  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng PHONG_LUU_TRU:", error.message);
  }
};

module.exports.DELETE = async (id) => {
  const [result] = await db.query(
    `DELETE FROM PHONG
     WHERE PHONG_ID = ?
       AND NOT EXISTS (
         SELECT 1
         FROM SU_DUNG_PHONG
         WHERE PHONG_ID = ?
       )`,
    [id, id],
  );

  return result;
};
