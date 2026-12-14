// Model bảng CHUC_VU (vai trò và cấp bậc nhân viên)
const db = require("../config/database");

module.exports.CHUC_VU = async () => {
  const q = `
    CREATE TABLE IF NOT EXISTS CHUC_VU (
      CV_ID INT AUTO_INCREMENT PRIMARY KEY,
      CV_TEN VARCHAR(100) NOT NULL,
      CV_LEVEL TINYINT UNSIGNED NOT NULL UNIQUE
    )
  `;
  try {
    await db.query(q);
    const [adminRoleRows] = await db.query(
      "SELECT CV_ID, CV_LEVEL, CV_TEN FROM CHUC_VU ORDER BY CV_LEVEL ASC LIMIT 1",
    );
    if (!adminRoleRows.length) {
      await db.query(
        "INSERT INTO CHUC_VU (CV_TEN, CV_LEVEL) VALUES ('Quản trị viên', 1)",
      );
    } else if (Number(adminRoleRows[0].CV_LEVEL) === 10) {
      await db.query(
        "UPDATE CHUC_VU SET CV_LEVEL = 1, CV_TEN = 'Quản trị viên' WHERE CV_ID = ?",
        [adminRoleRows[0].CV_ID],
      );
    } else if (adminRoleRows[0].CV_TEN === "Quản trị viên cấp cao") {
      await db.query(
        "UPDATE CHUC_VU SET CV_TEN = 'Quản trị viên' WHERE CV_ID = ?",
        [adminRoleRows[0].CV_ID],
      );
    }

    const [staffRoleRows] = await db.query(
      "SELECT CV_ID FROM CHUC_VU WHERE CV_LEVEL = 2 LIMIT 1",
    );
    if (!staffRoleRows.length) {
      await db.query(
        "INSERT INTO CHUC_VU (CV_TEN, CV_LEVEL) VALUES ('Nhân viên', 2)",
      );
    }
  } catch (error) {
    console.error("Lỗi tạo bảng CHUC_VU:", error.message);
  }
};
