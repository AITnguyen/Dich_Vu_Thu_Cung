// Middleware tải ảnh từ buffer lên Cloudinary qua upload_stream (không lưu file tạm)
const cloudinary = require("../config/cloudinary");

function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result);
      },
    );
    stream.end(buffer);
  });
}

module.exports.upload = async (req, res, next) => {
  if (req.file && req.file.buffer) {
    try {
      const result = await uploadBufferToCloudinary(req.file.buffer);
      req.body.thumbnail = result.secure_url;
    } catch (error) {
      console.error("Lỗi upload ảnh lên Cloudinary:", error.message || error);
      req.body.thumbnail = "";
      if (typeof req.flash === "function") {
        req.flash("error", "Không thể tải ảnh lên Cloudinary.");
      }
    }
  } else {
    req.body.thumbnail = req.body.thumbnail || "";
  }
  next();
};
