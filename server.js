const app = require("./src/app");
const { PORT } = require("./src/config/env");
const { initDatabaseSchema } = require("./src/config/initSchema");

// Inisialisasi skema 6 entitas MySQL lalu jalankan server HTTP
initDatabaseSchema().then(() => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[BacaLog API] Server aktif di port ${PORT}`);
    console.log(
      `[BacaLog API] Android Emulator Base URL: http://10.0.2.2:${PORT}/api/`,
    );
  });
});
