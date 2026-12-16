// Model bảng SU_DUNG_DICH_VU (lịch sử đặt và sử dụng dịch vụ)
const db = require("../config/database");

module.exports.SD_DICH_VU = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS SU_DUNG_DICH_VU (
      SDDV_ID INT AUTO_INCREMENT PRIMARY KEY,
      TN_ID INT NOT NULL,
      DV_ID INT NOT NULL,
      NV_ID INT DEFAULT NULL,
      SDDV_NGAYSUDUNG DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      SDDV_THANHTIEN DECIMAL(12, 0) NOT NULL CHECK (SDDV_THANHTIEN >= 0),
      SDDV_TRANGTHAI_DAT ENUM('ChoXacNhan', 'DaXacNhan', 'DaHoanThanh', 'TuChoi', 'DaHuy') NOT NULL DEFAULT 'ChoXacNhan',
      SDDV_PHUONGTHUCTT ENUM('TienMat', 'SePay') NOT NULL,
      SDDV_THANHTOAN ENUM('ChuaThanhToan', 'DaThanhToan', 'ChoHoanTien', 'DaHoanTien') NOT NULL DEFAULT 'ChuaThanhToan',
      SDDV_MAKHOAN VARCHAR(32) DEFAULT NULL UNIQUE,
      SDDV_NGAYDAT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sddv_tn (TN_ID),
      INDEX idx_sddv_dv (DV_ID),
      INDEX idx_sddv_nv (NV_ID),
      INDEX idx_sddv_date_pay (SDDV_NGAYSUDUNG, SDDV_THANHTOAN, SDDV_TRANGTHAI_DAT),
      FOREIGN KEY (TN_ID) REFERENCES THU_NUOI(TN_ID) ON DELETE RESTRICT,
      FOREIGN KEY (DV_ID) REFERENCES DICH_VU(DV_ID) ON DELETE RESTRICT,
      FOREIGN KEY (NV_ID) REFERENCES NHAN_VIEN(NV_ID) ON DELETE SET NULL
    )
  `;
  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng SD_DICH_VU:", error.message);
  }
};
