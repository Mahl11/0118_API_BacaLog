const dbPool = require("./db");

// Inisialisasi skema 6 entitas relasional saat startup server
async function initDatabaseSchema() {
  try {
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nama VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        bio_belajar VARCHAR(255) DEFAULT 'Semangat belajar dan membaca setiap hari!',
        refresh_token TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS kategori_topik (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        nama_topik VARCHAR(100) NOT NULL,
        deskripsi TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS bahan_bacaan (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        kategori_id INT NOT NULL,
        judul VARCHAR(150) NOT NULL,
        penulis_sumber VARCHAR(100) NOT NULL,
        total_halaman INT NOT NULL,
        status_baca ENUM('Belum Dibaca', 'Sedang Dibaca', 'Selesai') DEFAULT 'Belum Dibaca',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (kategori_id) REFERENCES kategori_topik(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS catatan_progres (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        bacaan_id INT NOT NULL,
        tanggal_baca VARCHAR(20) NOT NULL,
        halaman_dicapai INT NOT NULL,
        ringkasan_materi TEXT NOT NULL,
        target_harian INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (bacaan_id) REFERENCES bahan_bacaan(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS target_baca (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        bacaan_id INT NOT NULL,
        target_halaman INT NOT NULL,
        deadline VARCHAR(20) NOT NULL,
        status_target ENUM('Sedang Berjalan', 'Tercapai', 'Tertunda') DEFAULT 'Sedang Berjalan',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (bacaan_id) REFERENCES bahan_bacaan(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS catatan_fokus (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        fokus_materi VARCHAR(150) NOT NULL,
        keterangan TEXT NULL,
        target_selesai VARCHAR(20) NULL,
        status_fokus ENUM('Aktif', 'Selesai') DEFAULT 'Aktif',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    console.log(
      "[BacaLog API] Skema 6 tabel database relasional terverifikasi aktif.",
    );
  } catch (err) {
    console.error(
      "[BacaLog API] Gagal memverifikasi skema database:",
      err.message,
    );
  }
}

module.exports = { initDatabaseSchema };
