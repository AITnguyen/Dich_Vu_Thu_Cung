const express = require("express");
const router = express.Router();

const controller = require("../../controller/client/booking.controller");
const authMiddleware = require("../../middleware/auth.middleware");
const { ipnLimiter } = require("../../middleware/rateLimit.middleware");

// SePay gọi route này từ bên ngoài, nên để trước requireCustomer.
router.post("/sepay/ipn", ipnLimiter, controller.sepayIpn);

router.use(authMiddleware.requireCustomer);

router.get("/history", controller.history);
router.get("/payment/result", controller.paymentResult);

router.get("/services/:id", controller.serviceForm);
router.post("/services/:id", controller.servicePost);
router.get("/rooms/:id", controller.roomForm);
router.post("/rooms/:id", controller.roomPost);

router.get("/pay/services/:id", controller.payService);
router.get("/pay/rooms/:id", controller.payRoom);

router.post("/cancel/services/:id", controller.cancelService);
router.post("/cancel/rooms/:id", controller.cancelRoom);

router.post("/refund/services/:id", controller.refundService);
router.post("/refund/rooms/:id", controller.refundRoom);

module.exports = router;
