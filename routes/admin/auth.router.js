const express = require("express");
const router = express.Router();
const controller = require("../../controller/admin/auth.controller");
const passwordController = require("../../controller/shared/password.controller");
const { authLimiter, otpLimiter } = require("../../middleware/rateLimit.middleware");

router.get("/signin", controller.signin);
router.post("/signin", authLimiter, controller.signinPost);
router.post("/logout", controller.signout);

router.get("/forgot-password", (req, res) =>
  passwordController.forgotPage(req, res, "admin"),
);
router.post("/forgot-password", otpLimiter, (req, res) =>
  passwordController.sendResetOtp(req, res, "admin"),
);
router.get("/reset-password", (req, res) =>
  passwordController.resetPage(req, res, "admin"),
);
router.post("/reset-password", otpLimiter, (req, res) =>
  passwordController.resetPassword(req, res, "admin"),
);

module.exports = router;
