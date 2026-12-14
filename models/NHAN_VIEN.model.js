// Model bảng NHAN_VIEN (tài khoản nhân viên và quản trị viên)
const db = require("../config/database");

module.exports.NHAN_VIEN = async () => {
  const query = `
    CREATE TABLE IF NOT EXISTS NHAN_VIEN (
      NV_ID INT AUTO_INCREMENT PRIMARY KEY,
      NV_HOTEN VARCHAR(150) NOT NULL,
      NV_SDT VARCHAR(20) NOT NULL UNIQUE,
      NV_EMAIL VARCHAR(255) NOT NULL UNIQUE,
      NV_KEYCLOAK VARCHAR(100) DEFAULT NULL UNIQUE,
      CV_ID INT NOT NULL,
      NV_TRANGTHAI ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      INDEX idx_nv_cv (CV_ID),
      CONSTRAINT fk_nv_cv FOREIGN KEY (CV_ID) REFERENCES CHUC_VU(CV_ID) ON DELETE RESTRICT
    )
  `;
  await db.query(query);
};

module.exports.SELECT_NV = async (column, value) => {
  if (!["NV_ID", "NV_EMAIL", "NV_KEYCLOAK"].includes(column)) {
    throw new Error("Tên cột tìm nhân viên không hợp lệ");
  }

  const [rows] = await db.query(
    `SELECT n.*, c.CV_TEN, c.CV_LEVEL
     FROM NHAN_VIEN n
     LEFT JOIN CHUC_VU c ON c.CV_ID = n.CV_ID
     WHERE n.${column} = ?
     LIMIT 2`,
    [value],
  );

  if (column === "NV_EMAIL" && rows.length > 1) {
    throw new Error("Email nhân viên bị trùng trong cơ sở dữ liệu");
  }

  return rows[0] || null;
};

module.exports.UPDATE_KEYCLOAK = async (id, keycloakId) => {
  const [result] = await db.query(
    "UPDATE NHAN_VIEN SET NV_KEYCLOAK = ? WHERE NV_ID = ?",
    [keycloakId, id],
  );
  return result;
};
