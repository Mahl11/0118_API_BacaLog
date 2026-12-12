const dbPool = require("../config/db");
const {
  safeQueryString,
  validateRequiredText,
  parseStrictPositiveInt,
  validateRequiredIsoDate,
} = require("../utils/validators");

function validateProgresPayload(body) {
  const {
    bacaan_id,
    tanggal_baca,
    halaman_dicapai,
    ringkasan_materi,
    target_harian,
  } = body || {};

  const bacaanCheck = parseStrictPositiveInt(bacaan_id, "Bahan bacaan");
  if (bacaanCheck.error) return { error: bacaanCheck.error };

  const tanggalCheck = validateRequiredIsoDate(tanggal_baca, "Tanggal baca");
  if (tanggalCheck.error) return { error: tanggalCheck.error };

  const halCheck = parseStrictPositiveInt(halaman_dicapai, "Halaman dicapai");
  if (halCheck.error) return { error: halCheck.error };

  const ringkasanCheck = validateRequiredText(
    ringkasan_materi,
    "Ringkasan materi",
    10000,
  );
  if (ringkasanCheck.error) return { error: ringkasanCheck.error };

  let targetFinal = halCheck.value;
  if (
    target_harian !== undefined &&
    target_harian !== null &&
    String(target_harian).trim() !== ""
  ) {
    const targetCheck = parseStrictPositiveInt(target_harian, "Target harian");
    if (targetCheck.error) return { error: targetCheck.error };
    targetFinal = targetCheck.value;
  }

  return {
    value: {
      bacaanId: bacaanCheck.value,
      tanggalBaca: tanggalCheck.value,
      halamanDicapai: halCheck.value,
      ringkasanMateri: ringkasanCheck.value,
      targetHarian: targetFinal,
    },
  };
}

// Sinkronisasi otomatis status bahan_bacaan berdasarkan capaian halaman terbaru
async function syncBacaanStatus(bacaanId, halamanDicapai, bacaanItem) {
  if (
    halamanDicapai >= bacaanItem.total_halaman &&
    bacaanItem.status_baca !== "Selesai"
  ) {
    await dbPool.query(
      'UPDATE bahan_bacaan SET status_baca = "Selesai" WHERE id = ?',
      [bacaanId],
    );
  } else if (halamanDicapai > 0 && bacaanItem.status_baca === "Belum Dibaca") {
    await dbPool.query(
      'UPDATE bahan_bacaan SET status_baca = "Sedang Dibaca" WHERE id = ?',
      [bacaanId],
    );
  }
}

// GET /api/progres
async function getProgresList(req, res) {
  try {
    const userId = req.user.id;
    const search = safeQueryString(req.query.search);
    const bacaanId = safeQueryString(req.query.bacaan_id);

    let sql = `
      SELECT cp.id, cp.user_id, cp.bacaan_id, cp.tanggal_baca,
             cp.halaman_dicapai, cp.ringkasan_materi, cp.target_harian, cp.created_at,
             b.judul AS judul_bacaan, b.total_halaman,
             k.nama_topik AS nama_kategori
      FROM catatan_progres cp
      JOIN bahan_bacaan b ON cp.bacaan_id = b.id
      JOIN kategori_topik k ON b.kategori_id = k.id
      WHERE cp.user_id = ?
    `;
    const params = [userId];

    if (search.trim() !== "") {
      sql +=
        " AND (cp.ringkasan_materi LIKE ? OR cp.tanggal_baca LIKE ? OR b.judul LIKE ?)";
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (bacaanId.trim() !== "") {
      sql += " AND cp.bacaan_id = ?";
      params.push(bacaanId.trim());
    }

    sql += " ORDER BY cp.id DESC";

    const [rows] = await dbPool.query(sql, params);
    res.json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/progres
async function createProgres(req, res) {
  try {
    const userId = req.user.id;
    const parsed = validateProgresPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const {
      bacaanId,
      tanggalBaca,
      halamanDicapai,
      ringkasanMateri,
      targetHarian,
    } = parsed.value;

    const [bacaanCheck] = await dbPool.query(
      "SELECT id, total_halaman, status_baca FROM bahan_bacaan WHERE id = ? AND user_id = ?",
      [bacaanId, userId],
    );
    if (bacaanCheck.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Bahan bacaan yang dipilih tidak valid",
      });
    }

    const [result] = await dbPool.query(
      "INSERT INTO catatan_progres (user_id, bacaan_id, tanggal_baca, halaman_dicapai, ringkasan_materi, target_harian) VALUES (?, ?, ?, ?, ?, ?)",
      [
        userId,
        bacaanId,
        tanggalBaca,
        halamanDicapai,
        ringkasanMateri,
        targetHarian,
      ],
    );

    await syncBacaanStatus(bacaanId, halamanDicapai, bacaanCheck[0]);

    res.status(201).json({
      status: "success",
      message: "Catatan progres berhasil ditambahkan",
      id: result.insertId,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// PUT /api/progres/:id
async function updateProgres(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(
      req.params.id,
      "ID catatan progres",
    );
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const parsed = validateProgresPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const {
      bacaanId,
      tanggalBaca,
      halamanDicapai,
      ringkasanMateri,
      targetHarian,
    } = parsed.value;

    const [bacaanCheck] = await dbPool.query(
      "SELECT id, total_halaman, status_baca FROM bahan_bacaan WHERE id = ? AND user_id = ?",
      [bacaanId, userId],
    );
    if (bacaanCheck.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Bahan bacaan yang dipilih tidak valid",
      });
    }

    const [result] = await dbPool.query(
      "UPDATE catatan_progres SET bacaan_id = ?, tanggal_baca = ?, halaman_dicapai = ?, ringkasan_materi = ?, target_harian = ? WHERE id = ? AND user_id = ?",
      [
        bacaanId,
        tanggalBaca,
        halamanDicapai,
        ringkasanMateri,
        targetHarian,
        idCheck.value,
        userId,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Catatan progres tidak ditemukan atau bukan milik Anda",
      });
    }

    await syncBacaanStatus(bacaanId, halamanDicapai, bacaanCheck[0]);

    res.json({
      status: "success",
      message: "Catatan progres berhasil diperbarui",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// DELETE /api/progres/:id
async function deleteProgres(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(
      req.params.id,
      "ID catatan progres",
    );
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const [result] = await dbPool.query(
      "DELETE FROM catatan_progres WHERE id = ? AND user_id = ?",
      [idCheck.value, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Catatan progres tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Catatan progres berhasil dihapus",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

module.exports = {
  getProgresList,
  createProgres,
  updateProgres,
  deleteProgres,
};
