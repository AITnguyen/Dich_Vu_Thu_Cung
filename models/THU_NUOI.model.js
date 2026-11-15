const db = require("../config/database");

module.exports.THU_NUOI = async () => {
  let q = `
  CREATE TABLE IF NOT EXISTS THU_NUOI (
    TN_ID INT AUTO_INCREMENT PRIMARY KEY,
    TN_TEN VARCHAR(255) NOT NULL,
    TN_TUOI INT,
    TN_CANNANG FLOAT,
    KH_ID INT,
    GIONG_ID INT,
    TN_GHICHU LONGTEXT,
    FOREIGN KEY (KH_ID) REFERENCES KHACH_HANG(KH_ID) ON DELETE CASCADE,
    FOREIGN KEY (GIONG_ID) REFERENCES GIONG(GIONG_ID) ON DELETE SET NULL
  )
  `;
  try {
    await db.query(q);
    console.log("Tao bang THU_NUOI thanh cong");
  } catch (error) {
    console.log("Tao bang THU_NUOI that bai");
  }
};

module.exports.SELECT_BY_KH = async (KH_ID) => {
  const [rows] = await db.query(
    `SELECT t.*, g.GIONG_TEN, g.GIONG_LOAI
     FROM THU_NUOI t
     LEFT JOIN GIONG g ON g.GIONG_ID = t.GIONG_ID
     WHERE t.KH_ID = ?
     ORDER BY t.TN_ID DESC`,
    [KH_ID],
  );
  return rows;
};

module.exports.findByID = async (TN_ID) => {
  const [rows] = await db.query("SELECT * FROM THU_NUOI WHERE TN_ID = ?", [
    TN_ID,
  ]);
  return rows;
};

module.exports.INSERT = async (data) => {
  const [result] = await db.query(
    `INSERT INTO THU_NUOI (TN_TEN, TN_TUOI, TN_CANNANG, KH_ID, GIONG_ID, TN_GHICHU)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.TN_TEN,
      data.TN_TUOI ?? null,
      data.TN_CANNANG ?? null,
      data.KH_ID,
      data.GIONG_ID ?? null,
      data.TN_GHICHU || null,
    ],
  );
  return result;
};

module.exports.UPDATE = async (TN_ID, data) => {
  const [result] = await db.query(
    `UPDATE THU_NUOI
     SET TN_TEN = ?, TN_TUOI = ?, TN_CANNANG = ?, GIONG_ID = ?, TN_GHICHU = ?
     WHERE TN_ID = ?`,
    [
      data.TN_TEN,
      data.TN_TUOI ?? null,
      data.TN_CANNANG ?? null,
      data.GIONG_ID ?? null,
      data.TN_GHICHU || null,
      TN_ID,
    ],
  );
  return result;
};

module.exports.DELETE = async (TN_ID) => {
  const [result] = await db.query("DELETE FROM THU_NUOI WHERE TN_ID = ?", [
    TN_ID,
  ]);
  return result;
};

module.exports.COUNT_USAGE = async (TN_ID) => {
  const [rows] = await db.query(
    `SELECT
      (SELECT COUNT(*) FROM SU_DUNG_DICH_VU WHERE TN_ID = ?) +
      (SELECT COUNT(*) FROM SU_DUNG_PHONG WHERE TN_ID = ?) AS total`,
    [TN_ID, TN_ID],
  );
  return Number(rows[0]?.total || 0);
};
