const dbPool = require("../config/db");
const {
  safeQueryString,
  validateRequiredText,
  parseStrictPositiveInt,
} = require("../utils/validators");

const VALID_STATUS_BACA = ["Belum Dibaca", "Sedang Dibaca", "Selesai"];

function validateBacaanPayload(body) {
  const { kategori_id, judul, penulis_sumber, total_halaman, status_baca } =
    body || {};

  const kategoriCheck = parseStrictPositiveInt(kategori_id, "Kategori");
  if (kategoriCheck.error) return { error: kategoriCheck.error };

  const judulCheck = validateRequiredText(judul, "Judul bacaan", 150);
  if (judulCheck.error) return { error: judulCheck.error };

  const penulisCheck = validateRequiredText(
    penulis_sumber,
    "Penulis/sumber",
    100,
  );
  if (penulisCheck.error) return { error: penulisCheck.error };

  const halamanCheck = parseStrictPositiveInt(total_halaman, "Total halaman");
  if (halamanCheck.error) return { error: halamanCheck.error };

  const statusFinal = VALID_STATUS_BACA.includes(status_baca)
    ? status_baca
    : "Belum Dibaca";

  return {
    value: {
      kategoriId: kategoriCheck.value,
      judul: judulCheck.value,
      penulisSumber: penulisCheck.value,
      totalHalaman: halamanCheck.value,
      statusFinal,
    },
  };
}

// GET /api/bacaan
async function getBacaanList(req, res) {
  try {
    const userId = req.user.id;
    const search = safeQueryString(req.query.search);
    const kategoriId = safeQueryString(req.query.kategori_id);
    const statusBaca = safeQueryString(req.query.status_baca);

    let sql = `
      SELECT b.id, b.user_id, b.kategori_id, b.judul, b.penulis_sumber,
             b.total_halaman, b.status_baca, b.created_at,
             k.nama_topik AS nama_kategori,
             COALESCE(MAX(cp.halaman_dicapai), 0) AS halaman_terakhir
      FROM bahan_bacaan b
      JOIN kategori_topik k ON b.kategori_id = k.id
      LEFT JOIN catatan_progres cp ON cp.bacaan_id = b.id
      WHERE b.user_id = ?
    `;
    const params = [userId];

    if (search.trim() !== "") {
      sql +=
        " AND (b.judul LIKE ? OR b.penulis_sumber LIKE ? OR k.nama_topik LIKE ?)";
      const term = `%${search.trim()}%`;
      params.push(term, term, term);
    }

    if (kategoriId.trim() !== "") {
      sql += " AND b.kategori_id = ?";
      params.push(kategoriId.trim());
    }

    if (statusBaca.trim() !== "" && statusBaca !== "Semua") {
      sql += " AND b.status_baca = ?";
      params.push(statusBaca.trim());
    }

    sql += " GROUP BY b.id ORDER BY b.id DESC";

    const [rows] = await dbPool.query(sql, params);
    res.json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/bacaan
async function createBacaan(req, res) {
  try {
    const userId = req.user.id;
    const parsed = validateBacaanPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const { kategoriId, judul, penulisSumber, totalHalaman, statusFinal } =
      parsed.value;

    const [katCheck] = await dbPool.query(
      "SELECT id FROM kategori_topik WHERE id = ? AND user_id = ?",
      [kategoriId, userId],
    );
    if (katCheck.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Kategori topik yang dipilih tidak valid",
      });
    }

    const [result] = await dbPool.query(
      "INSERT INTO bahan_bacaan (user_id, kategori_id, judul, penulis_sumber, total_halaman, status_baca) VALUES (?, ?, ?, ?, ?, ?)",
      [userId, kategoriId, judul, penulisSumber, totalHalaman, statusFinal],
    );

    res.status(201).json({
      status: "success",
      message: "Bahan bacaan berhasil ditambahkan",
      id: result.insertId,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// PUT /api/bacaan/:id
async function updateBacaan(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(req.params.id, "ID bahan bacaan");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const parsed = validateBacaanPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ status: "error", message: parsed.error });
    }
    const { kategoriId, judul, penulisSumber, totalHalaman, statusFinal } =
      parsed.value;

    const [katCheck] = await dbPool.query(
      "SELECT id FROM kategori_topik WHERE id = ? AND user_id = ?",
      [kategoriId, userId],
    );
    if (katCheck.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Kategori topik yang dipilih tidak valid",
      });
    }

    const [result] = await dbPool.query(
      "UPDATE bahan_bacaan SET kategori_id = ?, judul = ?, penulis_sumber = ?, total_halaman = ?, status_baca = ? WHERE id = ? AND user_id = ?",
      [
        kategoriId,
        judul,
        penulisSumber,
        totalHalaman,
        statusFinal,
        idCheck.value,
        userId,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Bahan bacaan tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Bahan bacaan berhasil diperbarui",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// DELETE /api/bacaan/:id
async function deleteBacaan(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(req.params.id, "ID bahan bacaan");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const [result] = await dbPool.query(
      "DELETE FROM bahan_bacaan WHERE id = ? AND user_id = ?",
      [idCheck.value, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Bahan bacaan tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Bahan bacaan berhasil dihapus",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

module.exports = {
  getBacaanList,
  createBacaan,
  updateBacaan,
  deleteBacaan,
};
