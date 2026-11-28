const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const targetController = require("../controllers/targetController");

const router = express.Router();

router.use(authenticateToken);

router.get("/", targetController.getTargetList);
router.post("/", targetController.createTarget);
router.put("/:id", targetController.updateTarget);
router.delete("/:id", targetController.deleteTarget);

module.exports = router;
