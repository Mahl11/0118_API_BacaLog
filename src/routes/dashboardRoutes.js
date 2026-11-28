const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();

router.get("/statistik", authenticateToken, dashboardController.getStatistik);

module.exports = router;
