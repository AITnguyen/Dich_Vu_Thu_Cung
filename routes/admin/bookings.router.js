const express = require("express");
const router = express.Router();
const controller = require("../../controller/admin/bookings.controller");
const { requireHighestAdmin } = require("../../middleware/auth.middleware");

router.get("/", controller.index);
router.get("/detail/:type/:id", controller.detail);
router.post("/:type/:id/approve", controller.approve);
router.post("/:type/:id/reject", controller.reject);
router.post("/:type/:id/cash-paid", controller.markCashPaid);
router.post("/:type/:id/transfer-paid", controller.markTransferPaid);
router.post("/:type/:id/complete", controller.markCompleted);
router.post("/:type/:id/refund", requireHighestAdmin, controller.markRefunded);

module.exports = router;
