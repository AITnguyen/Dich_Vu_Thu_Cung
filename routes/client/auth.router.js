const express = require("express");
const router = express.Router();
const controller = require("../../controller/client/auth.controller");
const passwordController = require("../../controller/shared/password.controller");
const { authLimiter, otpLimiter } = require("../../middleware/rateLimit.middleware");

router.get("/signin", controller.signin);
router.post("/signin", authLimiter, controller.signinPost);
router.get("/signup", controller.signup);
router.post("/signup", otpLimiter, controller.signupPost);
router.get("/otp", controller.otp);
router.post("/otp", otpLimiter, controller.signupVerify);
router.post("/signout", controller.signout);

router.get("/forgot-password", (req, res) =>
  passwordController.forgotPage(req, res, "customer"),
);
router.post("/forgot-password", otpLimiter, (req, res) =>
  passwordController.sendResetOtp(req, res, "customer"),
);
router.get("/reset-password", (req, res) =>
  passwordController.resetPage(req, res, "customer"),
);
router.post("/reset-password", otpLimiter, (req, res) =>
  passwordController.resetPassword(req, res, "customer"),
);

module.exports = router;
