const mysql = require("mysql2/promise");
const { DB_CONFIG } = require("./env");

// Pool koneksi MySQL untuk seluruh controller API BacaLog
const dbPool = mysql.createPool(DB_CONFIG);

module.exports = dbPool;
