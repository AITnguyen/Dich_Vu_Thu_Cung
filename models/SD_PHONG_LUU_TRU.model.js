// Model bảng SU_DUNG_PHONG (lịch sử đặt và lưu trú phòng)
const db = require("../config/database");

module.exports.SD_PHONG_LUU_TRU = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS SU_DUNG_PHONG (
      SDP_ID INT AUTO_INCREMENT PRIMARY KEY,
      TN_ID INT NOT NULL,
      PHONG_ID INT NOT NULL,
      NV_ID INT DEFAULT NULL,
      SDP_NGAYNHAN DATETIME NOT NULL,
      SDP_NGAYTRA DATETIME NOT NULL,
      SDP_TONGTIEN DECIMAL(12, 0) NOT NULL CHECK (SDP_TONGTIEN >= 0),
      SDP_TRANGTHAI_DAT ENUM('ChoXacNhan', 'DaXacNhan', 'DaHoanThanh', 'TuChoi', 'DaHuy') NOT NULL DEFAULT 'ChoXacNhan',
      SDP_PHUONGTHUCTT ENUM('TienMat', 'SePay') NOT NULL,
      SDP_THANHTOAN ENUM('ChuaThanhToan', 'DaThanhToan', 'ChoHoanTien', 'DaHoanTien') NOT NULL DEFAULT 'ChuaThanhToan',
      SDP_MAKHOAN VARCHAR(32) DEFAULT NULL UNIQUE,
      SDP_NGAYDAT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sdp_phong_dates (PHONG_ID, SDP_NGAYNHAN, SDP_NGAYTRA),
      INDEX idx_sdp_tn_dates (TN_ID, SDP_NGAYNHAN, SDP_NGAYTRA),
      INDEX idx_sdp_nv (NV_ID),
      INDEX idx_sdp_date_pay (SDP_NGAYNHAN, SDP_THANHTOAN, SDP_TRANGTHAI_DAT),
      FOREIGN KEY (TN_ID) REFERENCES THU_NUOI(TN_ID) ON DELETE RESTRICT,
      FOREIGN KEY (PHONG_ID) REFERENCES PHONG(PHONG_ID) ON DELETE RESTRICT,
      FOREIGN KEY (NV_ID) REFERENCES NHAN_VIEN(NV_ID) ON DELETE SET NULL
    )
  `;
  try {
    await db.query(q);
  } catch (error) {
    console.error("Lỗi tạo bảng SD_PHONG_LUU_TRU:", error.message);
  }
};
