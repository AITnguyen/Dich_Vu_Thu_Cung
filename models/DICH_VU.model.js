// Model bảng DICH_VU (dịch vụ chăm sóc thú cưng)
const db = require("../config/database");

module.exports.DICH_VU = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS DICH_VU (
      DV_ID INT AUTO_INCREMENT PRIMARY KEY,
      DV_TEN VARCHAR(255) NOT NULL,
      DV_GIA DECIMAL(12, 0) NOT NULL CHECK (DV_GIA >= 0),
      DV_MOTA TEXT DEFAULT NULL,
      DV_TRANGTHAI ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      DV_ANH VARCHAR(500) DEFAULT NULL,
      DV_NGAYTAO DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_dv_status_id (DV_TRANGTHAI, DV_ID)
    )
  `;

  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng DICH_VU:", error.message);
  }
};

module.exports.DELETE = async (id) => {
  const [result] = await db.query(
    `DELETE FROM DICH_VU
     WHERE DV_ID = ?
       AND NOT EXISTS (
         SELECT 1
         FROM SU_DUNG_DICH_VU
         WHERE DV_ID = ?
       )`,
    [id, id],
  );

  return result;
};
