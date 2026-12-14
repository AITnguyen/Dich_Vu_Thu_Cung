// Cấu hình Multer lưu file ảnh tạm có kiểm tra định dạng và dung lượng
const multer = require("multer");

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function buildStorage() {
  return multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, "./public/uploads/");
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + "-" + file.originalname);
    },
  });
}

function imageFileFilter(req, file, cb) {
  if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
    return cb(null, true);
  }
  const err = new Error("Chỉ hỗ trợ file ảnh JPG, PNG, WEBP hoặc GIF.");
  err.code = "INVALID_FILE_TYPE";
  return cb(err, false);
}

module.exports = buildStorage;

module.exports.createImageUpload = () =>
  multer({
    storage: buildStorage(),
    limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    fileFilter: imageFileFilter,
  });
