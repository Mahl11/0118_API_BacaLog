const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const progresController = require("../controllers/progresController");

const router = express.Router();

router.use(authenticateToken);

router.get("/", progresController.getProgresList);
router.post("/", progresController.createProgres);
router.put("/:id", progresController.updateProgres);
router.delete("/:id", progresController.deleteProgres);

module.exports = router;
