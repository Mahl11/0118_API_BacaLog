const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config/env");

// Middleware verifikasi Bearer Access Token JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res
      .status(401)
      .json({ status: "error", message: "Token akses tidak ditemukan" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({
        status: "error",
        message: "Token tidak valid atau kadaluarsa",
      });
    }
    req.user = user;
    next();
  });
};

module.exports = authenticateToken;
