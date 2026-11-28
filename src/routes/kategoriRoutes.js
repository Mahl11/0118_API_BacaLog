const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const kategoriController = require("../controllers/kategoriController");

const router = express.Router();

router.use(authenticateToken);

router.get("/", kategoriController.getKategoriList);
router.post("/", kategoriController.createKategori);
router.put("/:id", kategoriController.updateKategori);
router.delete("/:id", kategoriController.deleteKategori);

module.exports = router;
