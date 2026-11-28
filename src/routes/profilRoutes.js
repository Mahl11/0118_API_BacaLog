const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const profilController = require("../controllers/profilController");

const router = express.Router();

router.use(authenticateToken);

router.get("/", profilController.getProfil);
router.put("/", profilController.updateProfil);
router.get("/fokus", profilController.getFokusList);
router.post("/fokus", profilController.createFokus);
router.put("/fokus/:id", profilController.updateFokus);
router.delete("/fokus/:id", profilController.deleteFokus);

module.exports = router;
