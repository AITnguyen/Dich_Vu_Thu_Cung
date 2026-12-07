const express = require("express");
const router = express.Router();
const controller = require("../../controller/admin/pets.controller");

router.get("/", controller.index);
router.get("/detail/:id", controller.detail);
router.get("/edit/:id", controller.edit);
router.post("/edit/:id", controller.editPost);
router.post("/status/:id", controller.toggleStatus);
router.post("/delete/:id", controller.deleteCustomer);
router.post("/pet-add/:customerId", controller.addPet);
router.post("/pet-edit/:petId", controller.editPet);
router.post("/pet-delete/:petId", controller.deletePet);

module.exports = router;
