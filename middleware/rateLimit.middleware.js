// Middleware giới hạn tần suất request cho đăng nhập và OTP
const { rateLimit } = require("express-rate-limit");

function buildLimiter(max, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      if (typeof req.flash === "function") {
        req.flash("error", message);
      }
      return res.redirect(req.get("Referrer") || "/");
    },
  });
}

module.exports.authLimiter = buildLimiter(
  15,
  "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.",
);

module.exports.otpLimiter = buildLimiter(
  5,
  "Bạn đã yêu cầu hoặc nhập mã xác thực quá nhiều lần. Vui lòng thử lại sau 15 phút.",
);

module.exports.ipnLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).json({ error: "Quá nhiều yêu cầu IPN." }),
});
