const express = require("express");
const dbPool = require("../config/db");

const authRoutes = require("./authRoutes");
const profilRoutes = require("./profilRoutes");
const dashboardRoutes = require("./dashboardRoutes");
const kategoriRoutes = require("./kategoriRoutes");
const bacaanRoutes = require("./bacaanRoutes");
const progresRoutes = require("./progresRoutes");
const targetRoutes = require("./targetRoutes");

const router = express.Router();

// Endpoint pemeriksaan status server dan koneksi MySQL
router.get("/health", async (_req, res) => {
  try {
    await dbPool.query("SELECT 1");
    res.json({
      status: "success",
      service: "0118_API_BacaLog",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: "error",
      service: "0118_API_BacaLog",
      database: "disconnected",
      message: err.message,
    });
  }
});

router.use("/auth", authRoutes);
router.use("/profil", profilRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/kategori", kategoriRoutes);
router.use("/bacaan", bacaanRoutes);
router.use("/progres", progresRoutes);
router.use("/target", targetRoutes);

module.exports = router;
