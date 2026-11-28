const bcrypt = require("bcrypt");
const dbPool = require("../config/db");

const VALID_FOKUS_STATUS = ["Aktif", "Selesai"];

// GET /api/profil
async function getProfil(req, res) {
  try {
    const userId = req.user.id;
    const [users] = await dbPool.query(
      "SELECT id, nama, email, bio_belajar, created_at FROM users WHERE id = ?",
      [userId],
    );
    if (users.length === 0) {
      return res
        .status(404)
        .json({ status: "error", message: "Pengguna tidak ditemukan" });
    }

    res.json({
      status: "success",
      data: users[0],
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// PUT /api/profil
async function updateProfil(req, res) {
  try {
    const userId = req.user.id;
    const { nama, bio_belajar, password_lama, password_baru } = req.body;

    if (!nama || nama.trim() === "") {
      return res
        .status(400)
        .json({ status: "error", message: "Nama lengkap tidak boleh kosong" });
    }

    if (password_baru && password_baru.trim() !== "") {
      if (!password_lama) {
        return res.status(400).json({
          status: "error",
          message: "Kata sandi lama wajib diisi untuk verifikasi",
        });
      }
      if (password_baru.trim().length < 6) {
        return res.status(400).json({
          status: "error",
          message: "Kata sandi baru minimal 6 karakter",
        });
      }

      const [users] = await dbPool.query(
        "SELECT password FROM users WHERE id = ?",
        [userId],
      );
      if (users.length === 0) {
        return res
          .status(404)
          .json({ status: "error", message: "Pengguna tidak ditemukan" });
      }

      const isMatch = await bcrypt.compare(password_lama, users[0].password);
      if (!isMatch) {
        return res
          .status(401)
          .json({ status: "error", message: "Kata sandi lama salah" });
      }

      const hashed = await bcrypt.hash(password_baru.trim(), 10);
      await dbPool.query(
        "UPDATE users SET nama = ?, bio_belajar = ?, password = ? WHERE id = ?",
        [
          nama.trim(),
          bio_belajar ? bio_belajar.trim() : null,
          hashed,
          userId,
        ],
      );
    } else {
      await dbPool.query(
        "UPDATE users SET nama = ?, bio_belajar = ? WHERE id = ?",
        [
          nama.trim(),
          bio_belajar ? bio_belajar.trim() : null,
          userId,
        ],
      );
    }

    const [updated] = await dbPool.query(
      "SELECT id, nama, email, bio_belajar, created_at FROM users WHERE id = ?",
      [userId],
    );
    res.json({
      status: "success",
      message: "Profil pengguna berhasil diperbarui",
      data: updated[0],
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// GET /api/profil/fokus
async function getFokusList(req, res) {
  try {
    const userId = req.user.id;
    const search = req.query.search || "";

    let sql =
      "SELECT id, user_id, fokus_materi, keterangan, target_selesai, status_fokus, created_at FROM catatan_fokus WHERE user_id = ?";
    const params = [userId];

    if (search.trim() !== "") {
      sql +=
        " AND (fokus_materi LIKE ? OR keterangan LIKE ? OR status_fokus LIKE ?)";
      const q = `%${search.trim()}%`;
      params.push(q, q, q);
    }

    sql += " ORDER BY id DESC";
    const [rows] = await dbPool.query(sql, params);

    res.json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/profil/fokus
async function createFokus(req, res) {
  try {
    const userId = req.user.id;
    const { fokus_materi, keterangan, target_selesai, status_fokus } = req.body;

    if (!fokus_materi || fokus_materi.trim() === "") {
      return res.status(400).json({
        status: "error",
        message: "Fokus materi belajar tidak boleh kosong",
      });
    }

    const statusFinal = VALID_FOKUS_STATUS.includes(status_fokus)
      ? status_fokus
      : "Aktif";

    const [result] = await dbPool.query(
      "INSERT INTO catatan_fokus (user_id, fokus_materi, keterangan, target_selesai, status_fokus) VALUES (?, ?, ?, ?, ?)",
      [
        userId,
        fokus_materi.trim(),
        keterangan ? keterangan.trim() : null,
        target_selesai ? target_selesai.trim() : null,
        statusFinal,
      ],
    );

    res.status(201).json({
      status: "success",
      message: "Catatan fokus belajar berhasil ditambahkan",
      data: {
        id: result.insertId,
        user_id: userId,
        fokus_materi: fokus_materi.trim(),
        keterangan: keterangan ? keterangan.trim() : null,
        target_selesai: target_selesai ? target_selesai.trim() : null,
        status_fokus: statusFinal,
      },
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// PUT /api/profil/fokus/:id
async function updateFokus(req, res) {
  try {
    const userId = req.user.id;
    const fokusId = req.params.id;
    const { fokus_materi, keterangan, target_selesai, status_fokus } = req.body;

    if (!fokus_materi || fokus_materi.trim() === "") {
      return res.status(400).json({
        status: "error",
        message: "Fokus materi belajar tidak boleh kosong",
      });
    }

    const statusFinal = VALID_FOKUS_STATUS.includes(status_fokus)
      ? status_fokus
      : "Aktif";

    const [result] = await dbPool.query(
      "UPDATE catatan_fokus SET fokus_materi = ?, keterangan = ?, target_selesai = ?, status_fokus = ? WHERE id = ? AND user_id = ?",
      [
        fokus_materi.trim(),
        keterangan ? keterangan.trim() : null,
        target_selesai ? target_selesai.trim() : null,
        statusFinal,
        fokusId,
        userId,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Catatan fokus tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Catatan fokus belajar berhasil diperbarui",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// DELETE /api/profil/fokus/:id
async function deleteFokus(req, res) {
  try {
    const userId = req.user.id;
    const fokusId = req.params.id;

    const [result] = await dbPool.query(
      "DELETE FROM catatan_fokus WHERE id = ? AND user_id = ?",
      [fokusId, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Catatan fokus tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Catatan fokus belajar berhasil dihapus",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

module.exports = {
  getProfil,
  updateProfil,
  getFokusList,
  createFokus,
  updateFokus,
  deleteFokus,
};
