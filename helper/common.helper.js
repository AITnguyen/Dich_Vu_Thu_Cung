// Các hàm tiện ích dùng chung cho các controller
const db = require("../config/database");

function positiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function getFlashMessages(req) {
  return {
    successMessage: req.flash("success")[0] || "",
    errorMessage: req.flash("error")[0] || "",
  };
}

function formatDate(value) {
  if (!value) return "Chưa cập nhật";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return [
    String(d.getDate()).padStart(2, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    d.getFullYear(),
  ].join("/");
}

async function findOrCreateBreed(species, breedName) {
  const cleanSpecies = String(species || "").trim() || "Thú cưng";
  const cleanBreed = String(breedName || "").trim() || cleanSpecies;

  await db.query(
    "INSERT IGNORE INTO GIONG (GIONG_TEN, GIONG_LOAI) VALUES (?, ?)",
    [cleanBreed, cleanSpecies],
  );

  const [[row]] = await db.query(
    "SELECT GIONG_ID FROM GIONG WHERE GIONG_LOAI = ? AND GIONG_TEN = ? LIMIT 1",
    [cleanSpecies, cleanBreed],
  );

  return row ? row.GIONG_ID : null;
}

module.exports = {
  positiveId,
  getFlashMessages,
  formatDate,
  findOrCreateBreed,
};
