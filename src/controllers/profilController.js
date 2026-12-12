const bcrypt = require("bcrypt");
const dbPool = require("../config/db");
const {
  safeQueryString,
  validateRequiredText,
  validateOptionalText,
  validateOptionalIsoDate,
  validatePassword,
  parseStrictPositiveInt,
} = require("../utils/validators");

const VALID_FOKUS_STATUS = ["Aktif", "Selesai"];

function validateFokusPayload(body) {
  const { fokus_materi, keterangan, target_selesai, status_fokus } =
    body || {};

  const materiCheck = validateRequiredText(
    fokus_materi,
    "Fokus materi belajar",
    150,
  );
  if (materiCheck.error) return { error: materiCheck.error };

  const ketCheck = validateOptionalText(keterangan, "Keterangan", 5000);
  if (ketCheck.error) return { error: ketCheck.error };

  const targetCheck = validateOptionalIsoDate(target_selesai, "Target selesai");
  if (targetCheck.error) return { error: targetCheck.error };

  const statusFinal = VALID_FOKUS_STATUS.includes(status_fokus)
    ? status_fokus
    : "Aktif";

  return {
    value: {
      fokusMateri: materiCheck.value,
      keterangan: ketCheck.value,
      targetSelesai: targetCheck.value,
      statusFinal,
    },
  };
}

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
    const { nama, bio_belajar, password_lama, password_baru } = req.body || {};

    const namaCheck = validateRequiredText(nama, "Nama lengkap", 100);
    if (namaCheck.error) {
      return res.status(400).json({ status: "error", message: namaCheck.error });
    }

    const bioCheck = validateOptionalText(bio_belajar, "Bio belajar", 255);
    if (bioCheck.error) {
      return res.status(400).json({ status: "error", message: bioCheck.error });
    }

    const hasNewPassword =
      password_baru !== undefined &&
      password_baru !== null &&
      String(password_baru).trim() !== "";

    if (hasNewPassword) {
      if (typeof password_lama !== "string" || password_lama.trim() === "") {
        return res.status(400).json({
          status: "error",
          message: "Kata sandi lama wajib diisi untuk verifikasi",
        });
      }
      const newPwCheck = validatePassword(password_baru, "Kata sandi baru");
      if (newPwCheck.error) {
        return res
          .status(400)
          .json({ status: "error", message: newPwCheck.error });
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

      const isMatch = await bcrypt.compare(
        password_lama.trim(),
        users[0].password,
      );
      if (!isMatch) {
        return res
          .status(401)
          .json({ status: "error", message: "Kata sandi lama salah" });
      }

      const hashed = await bcrypt.hash(newPwCheck.value, 10);
      await dbPool.query(
        "UPDATE users SET nama = ?, bio_belajar = ?, password = ? WHERE id = ?",
        [namaCheck.value, bioCheck.value, hashed, userId],
      );
    } else {
      await dbPool.query(
        "UPDATE users SET nama = ?, bio_belajar = ? WHERE id = ?",
        [namaCheck.value, bioCheck.value, userId],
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
    const search = safeQueryString(req.query.search);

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
    const parsed = validateFokusPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const { fokusMateri, keterangan, targetSelesai, statusFinal } =
      parsed.value;

    const [result] = await dbPool.query(
      "INSERT INTO catatan_fokus (user_id, fokus_materi, keterangan, target_selesai, status_fokus) VALUES (?, ?, ?, ?, ?)",
      [userId, fokusMateri, keterangan, targetSelesai, statusFinal],
    );

    res.status(201).json({
      status: "success",
      message: "Catatan fokus belajar berhasil ditambahkan",
      data: {
        id: result.insertId,
        user_id: userId,
        fokus_materi: fokusMateri,
        keterangan,
        target_selesai: targetSelesai,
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
    const idCheck = parseStrictPositiveInt(req.params.id, "ID catatan fokus");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const parsed = validateFokusPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const { fokusMateri, keterangan, targetSelesai, statusFinal } =
      parsed.value;

    const [result] = await dbPool.query(
      "UPDATE catatan_fokus SET fokus_materi = ?, keterangan = ?, target_selesai = ?, status_fokus = ? WHERE id = ? AND user_id = ?",
      [
        fokusMateri,
        keterangan,
        targetSelesai,
        statusFinal,
        idCheck.value,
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
    const idCheck = parseStrictPositiveInt(req.params.id, "ID catatan fokus");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const [result] = await dbPool.query(
      "DELETE FROM catatan_fokus WHERE id = ? AND user_id = ?",
      [idCheck.value, userId],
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
