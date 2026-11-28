// Middleware handler untuk endpoint tidak ditemukan (404)
const notFoundHandler = (req, res) => {
  res.status(404).json({
    status: "error",
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
};

// Middleware global handler untuk error tak terduga (500)
const errorHandler = (err, req, res, next) => {
  console.error("[BacaLog API Error]", err);
  res.status(err.status || 500).json({
    status: "error",
    message: err.message || "Terjadi kesalahan internal server",
  });
};

module.exports = { notFoundHandler, errorHandler };
