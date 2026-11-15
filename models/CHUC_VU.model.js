const db = require("../config/database");

module.exports.CHUC_VU = async () => {
  let q = `
  CREATE TABLE IF NOT EXISTS CHUC_VU (
    CV_ID INT AUTO_INCREMENT PRIMARY KEY,
    CV_TEN VARCHAR(255) NOT NULL,
    CV_LEVEL INT NOT NULL,
    CV_MOTA LONGTEXT,
    CV_TRANGTHAI VARCHAR(50) DEFAULT 'active',
    CV_NGAYTAO DATE
  )
  `;
  try {
    await db.query(q);
    const [rows] = await db.query(
      "SELECT CV_ID, CV_LEVEL FROM CHUC_VU ORDER BY CV_LEVEL ASC LIMIT 1",
    );
    if (!rows.length) {
      await db.query(
        `INSERT INTO CHUC_VU (CV_TEN, CV_LEVEL, CV_MOTA, CV_TRANGTHAI, CV_NGAYTAO)
         VALUES ('Quản trị viên cấp cao', 1, 'Toàn quyền hệ thống', 'active', CURDATE())`,
      );
    } else if (Number(rows[0].CV_LEVEL) === 10) {
      await db.query("UPDATE CHUC_VU SET CV_LEVEL = 1 WHERE CV_ID = ?", [
        rows[0].CV_ID,
      ]);
    }
    console.log("Tao bang CHUC_VU thanh cong");
  } catch (error) {
    console.log("Tao bang CHUC_VU that bai");
  }
};

module.exports.INSERT = async (data) => {
  data.CV_MOTA = data.CV_MOTA || null;
  const q = `
    INSERT INTO CHUC_VU (CV_TEN, CV_LEVEL, CV_MOTA, CV_TRANGTHAI, CV_NGAYTAO)
    VALUES (?, ?, ?, ?, ?)
  `;
  await db.query(q, [
    data.CV_TEN,
    data.CV_LEVEL,
    data.CV_MOTA,
    data.CV_TRANGTHAI || "active",
    data.CV_NGAYTAO,
  ]);
};

module.exports.UPDATE = async (CV_ID, data) => {
  data.CV_MOTA = data.CV_MOTA || null;
  const q = `
    UPDATE CHUC_VU
    SET CV_TEN = ?, CV_MOTA = ?, CV_TRANGTHAI = ?
    WHERE CV_ID = ?
  `;
  await db.query(q, [data.CV_TEN, data.CV_MOTA, data.CV_TRANGTHAI, CV_ID]);
};

module.exports.COUNT_LEVEL = async () => {
  const [data] = await db.query("SELECT COUNT(*) FROM CHUC_VU");
  return data;
};

module.exports.SELECT = async () => {
  const [data] = await db.query("SELECT * FROM CHUC_VU ORDER BY CV_LEVEL ASC");
  return data;
};

module.exports.FindByID = async (id) => {
  const [data] = await db.query("SELECT * FROM CHUC_VU WHERE CV_ID = ?", [id]);
  return data;
};

module.exports.SELECT_ACTIVE = async () => {
  const [data] = await db.query(
    "SELECT * FROM CHUC_VU WHERE CV_TRANGTHAI = 'active' ORDER BY CV_LEVEL ASC",
  );
  return data;
};

module.exports.DELETE = async (id) => {
  await db.query("DELETE FROM CHUC_VU WHERE CV_ID = ?", [id]);
};
