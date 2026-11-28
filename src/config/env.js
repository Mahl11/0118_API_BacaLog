require("dotenv").config();

module.exports = {
  PORT: process.env.PORT || 5000,
  JWT_SECRET:
    process.env.JWT_SECRET || "bacalog_super_secret_jwt_key_2026",
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || "bacalog_super_refresh_secret_key_2026",
  DB_CONFIG: {
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "bacalog_db",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  },
};
