// Model bảng HOA_DON
const db = require("../config/database");

module.exports.HOA_DON = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS HOA_DON (
      HD_ID INT AUTO_INCREMENT PRIMARY KEY,
      KH_ID INT DEFAULT NULL,
      NV_ID INT DEFAULT NULL,
      HD_LOAI ENUM('service', 'room') NOT NULL,
      HD_MA_LICH INT NOT NULL,
      HD_PHUONGTHUCTT ENUM('TienMat', 'SePay') NOT NULL,
      HD_TONGTIEN DECIMAL(12, 0) NOT NULL CHECK (HD_TONGTIEN >= 0),
      HD_NGAYLAP DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_hd_ref (HD_LOAI, HD_MA_LICH),
      INDEX idx_hd_kh (KH_ID),
      INDEX idx_hd_nv (NV_ID),
      FOREIGN KEY (KH_ID) REFERENCES KHACH_HANG(KH_ID) ON DELETE SET NULL,
      FOREIGN KEY (NV_ID) REFERENCES NHAN_VIEN(NV_ID) ON DELETE SET NULL
    )
  `;
  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng HOA_DON:", error.message);
  }
};

module.exports.INSERT = async ({
  KH_ID,
  NV_ID = null,
  HD_LOAI,
  HD_MA_LICH,
  HD_PHUONGTHUCTT,
  HD_TONGTIEN,
}) => {
  const [result] = await db.query(
    `INSERT IGNORE INTO HOA_DON
       (KH_ID, NV_ID, HD_LOAI, HD_MA_LICH, HD_PHUONGTHUCTT, HD_TONGTIEN)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      KH_ID || null,
      NV_ID || null,
      HD_LOAI,
      HD_MA_LICH,
      HD_PHUONGTHUCTT,
      Math.round(Number(HD_TONGTIEN || 0)),
    ],
  );
  return result;
};
