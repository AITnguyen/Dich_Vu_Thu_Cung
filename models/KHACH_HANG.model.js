// Model bảng KHACH_HANG (thông tin khách hàng)
const db = require("../config/database");

const allowedColumns = ["KH_ID", "KH_EMAIL", "KH_KEYCLOAK", "KH_SDT", "KH_CCCD"];

module.exports.KHACH_HANG = async () => {
  const query = `
    CREATE TABLE IF NOT EXISTS KHACH_HANG (
      KH_ID INT AUTO_INCREMENT PRIMARY KEY,
      KH_HOTEN VARCHAR(150) NOT NULL,
      KH_EMAIL VARCHAR(255) NOT NULL UNIQUE,
      KH_KEYCLOAK VARCHAR(100) DEFAULT NULL UNIQUE,
      KH_GIOITINH ENUM('Nam', 'Nữ', 'Khác') DEFAULT NULL,
      KH_SDT VARCHAR(20) DEFAULT NULL UNIQUE,
      KH_CCCD VARCHAR(20) DEFAULT NULL UNIQUE,
      KH_DIACHI VARCHAR(255) DEFAULT NULL,
      KH_TRANGTHAI ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
      KH_NGAYTAO DATE DEFAULT (CURRENT_DATE),
      INDEX idx_kh_status_id (KH_TRANGTHAI, KH_ID)
    )
  `;
  await db.query(query);
};

module.exports.INSERT = async (data) => {
  const query =
    "INSERT INTO KHACH_HANG " +
    "(KH_HOTEN, KH_EMAIL, KH_KEYCLOAK, KH_SDT, KH_CCCD, KH_NGAYTAO) " +
    "VALUES (?, ?, ?, ?, ?, ?)";
  const [result] = await db.query(query, [
    data.KH_HOTEN,
    data.KH_EMAIL,
    data.KH_KEYCLOAK,
    data.KH_SDT || null,
    data.KH_CCCD || null,
    data.KH_NGAYTAO,
  ]);
  return result;
};

module.exports.SELECT_KH = async (column, value) => {
  if (!allowedColumns.includes(column)) {
    throw new Error("Tên cột tìm khách hàng không hợp lệ");
  }

  const [rows] = await db.query(
    "SELECT * FROM KHACH_HANG WHERE " + column + " = ? LIMIT 1",
    [value],
  );
  return rows[0] || null;
};

module.exports.findByID = async (id) => {
  const [rows] = await db.query("SELECT * FROM KHACH_HANG WHERE KH_ID = ?", [
    id,
  ]);
  return rows;
};

module.exports.findDuplication = async (column, value) => {
  if (!["KH_EMAIL", "KH_SDT", "KH_CCCD"].includes(column)) {
    throw new Error("Tên cột kiểm tra trùng không hợp lệ");
  }
  return module.exports.SELECT_KH(column, value);
};

module.exports.findDuplicationUpdate = async (column, value, KH_ID) => {
  if (!["KH_EMAIL", "KH_SDT", "KH_CCCD"].includes(column)) {
    throw new Error("Tên cột kiểm tra trùng không hợp lệ");
  }
  const [rows] = await db.query(
    `SELECT * FROM KHACH_HANG WHERE ${column} = ? AND KH_ID != ?`,
    [value, KH_ID],
  );
  return rows;
};

module.exports.UPDATE_KEYCLOAK = async (id, keycloakId) => {
  const [result] = await db.query(
    "UPDATE KHACH_HANG SET KH_KEYCLOAK = ? WHERE KH_ID = ?",
    [keycloakId, id],
  );
  return result;
};

module.exports.UPDATE_PROFILE = async (id, data) => {
  const [result] = await db.query(
    `UPDATE KHACH_HANG
     SET KH_HOTEN = ?, KH_GIOITINH = ?, KH_SDT = ?, KH_CCCD = ?, KH_DIACHI = ?
     WHERE KH_ID = ?`,
    [
      data.fullName,
      data.gender || null,
      data.phone || null,
      data.cccd || null,
      data.address || null,
      id,
    ],
  );
  return result;
};

module.exports.UPDATE = async (KH_ID, data) => {
  const [result] = await db.query(
    `UPDATE KHACH_HANG
     SET KH_HOTEN = ?, KH_GIOITINH = ?, KH_SDT = ?, KH_CCCD = ?, KH_DIACHI = ?, KH_TRANGTHAI = ?
     WHERE KH_ID = ?`,
    [
      data.KH_HOTEN,
      data.KH_GIOITINH || null,
      data.KH_SDT || null,
      data.KH_CCCD || null,
      data.KH_DIACHI || null,
      data.KH_TRANGTHAI || "active",
      KH_ID,
    ],
  );
  return result;
};

module.exports.CHANGE_STATUS = async (id, status) => {
  const [result] = await db.query(
    "UPDATE KHACH_HANG SET KH_TRANGTHAI = ? WHERE KH_ID = ?",
    [status, id],
  );
  return result;
};

module.exports.DELETE_USER = async (id) => {
  const [result] = await db.query("DELETE FROM KHACH_HANG WHERE KH_ID = ?", [
    id,
  ]);
  return result;
};

module.exports.COUNT = async (find = {}) => {
  const params = [];
  const conditions = [];

  let q = "SELECT COUNT(*) AS total FROM KHACH_HANG k";

  if (find.search) {
    conditions.push("(k.KH_HOTEN LIKE ? OR k.KH_EMAIL LIKE ? OR k.KH_SDT LIKE ?)");
    const keyword = `%${find.search}%`;
    params.push(keyword, keyword, keyword);
  }

  if (find.status) {
    conditions.push("k.KH_TRANGTHAI = ?");
    params.push(find.status);
  }

  if (conditions.length > 0) {
    q += " WHERE " + conditions.join(" AND ");
  }

  const [rows] = await db.query(q, params);
  return rows;
};

module.exports.SELECT = async (find = {}, pagination = { limit: 5, offset: 0 }) => {
  const params = [];
  const conditions = [];

  let q = `
    SELECT k.*,
      (SELECT COUNT(*) FROM THU_NUOI t WHERE t.KH_ID = k.KH_ID) AS petCount
    FROM KHACH_HANG k
  `;

  if (find.search) {
    conditions.push("(k.KH_HOTEN LIKE ? OR k.KH_EMAIL LIKE ? OR k.KH_SDT LIKE ?)");
    const keyword = `%${find.search}%`;
    params.push(keyword, keyword, keyword);
  }

  if (find.status) {
    conditions.push("k.KH_TRANGTHAI = ?");
    params.push(find.status);
  }

  if (conditions.length > 0) {
    q += " WHERE " + conditions.join(" AND ");
  }

  q += " ORDER BY k.KH_ID DESC LIMIT ? OFFSET ?";
  params.push(pagination.limit, pagination.offset);

  const [rows] = await db.query(q, params);
  return rows;
};
