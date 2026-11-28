const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const bacaanController = require("../controllers/bacaanController");

const router = express.Router();

router.use(authenticateToken);

router.get("/", bacaanController.getBacaanList);
router.post("/", bacaanController.createBacaan);
router.put("/:id", bacaanController.updateBacaan);
router.delete("/:id", bacaanController.deleteBacaan);

module.exports = router;
