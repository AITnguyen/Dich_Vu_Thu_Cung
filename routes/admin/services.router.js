const express = require("express");
const router = express.Router();

const controller = require("../../controller/admin/services.controller");
const storageHelper = require("../../helper/storage.helper");
const uploadCloud = require("../../middleware/uploadCloud.middleware");
const { requireHighestAdmin } = require("../../middleware/auth.middleware");

const upload = storageHelper.createImageUpload();

router.get("/create", requireHighestAdmin, controller.create);
router.post(
  "/create",
  requireHighestAdmin,
  upload.single("thumbnail"),
  uploadCloud.upload,
  controller.createPost,
);

router.get("/detail/:id", controller.detail);

router.get("/edit/:id", requireHighestAdmin, controller.edit);
router.post(
  "/edit/:id",
  requireHighestAdmin,
  upload.single("thumbnail"),
  uploadCloud.upload,
  controller.editPatch,
);

router.post("/delete/:id", requireHighestAdmin, controller.deleteItem);
router.get("/", controller.index);

module.exports = router;
