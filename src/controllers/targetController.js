const dbPool = require("../config/db");
const {
  safeQueryString,
  parseStrictPositiveInt,
  validateRequiredIsoDate,
} = require("../utils/validators");

const VALID_STATUS_TARGET = ["Sedang Berjalan", "Tercapai", "Tertunda"];

// GET /api/target
async function getTargetList(req, res) {
  try {
    const userId = req.user.id;
    const search = safeQueryString(req.query.search);

    let sql = `
      SELECT t.id, t.user_id, t.bacaan_id, t.target_halaman, t.deadline, t.status_target, t.created_at,
             bb.judul AS judul_bacaan, bb.total_halaman, bb.status_baca,
             kt.nama_topik AS nama_kategori,
             COALESCE(MAX(cp.halaman_dicapai), 0) AS capaian_tertinggi
      FROM target_baca t
      JOIN bahan_bacaan bb ON t.bacaan_id = bb.id
      LEFT JOIN kategori_topik kt ON bb.kategori_id = kt.id
      LEFT JOIN catatan_progres cp ON cp.bacaan_id = bb.id AND cp.user_id = t.user_id
      WHERE t.user_id = ?
    `;
    const params = [userId];

    if (search.trim() !== "") {
      sql +=
        " AND (bb.judul LIKE ? OR t.deadline LIKE ? OR t.status_target LIKE ? OR kt.nama_topik LIKE ?)";
      const q = `%${search.trim()}%`;
      params.push(q, q, q, q);
    }

    sql += " GROUP BY t.id ORDER BY t.id DESC";

    const [rows] = await dbPool.query(sql, params);

    res.json({
      status: "success",
      data: rows,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/target
async function createTarget(req, res) {
  try {
    const userId = req.user.id;
    const { bacaan_id, target_halaman, deadline, status_target } =
      req.body || {};

    const bacaanCheck = parseStrictPositiveInt(bacaan_id, "Bahan bacaan");
    if (bacaanCheck.error) {
      return res
        .status(400)
        .json({ status: "error", message: bacaanCheck.error });
    }

    const halCheck = parseStrictPositiveInt(target_halaman, "Target halaman");
    if (halCheck.error) {
      return res.status(400).json({ status: "error", message: halCheck.error });
    }

    const deadlineCheck = validateRequiredIsoDate(deadline, "Tenggat waktu");
    if (deadlineCheck.error) {
      return res
        .status(400)
        .json({ status: "error", message: deadlineCheck.error });
    }

    const [bacaanRows] = await dbPool.query(
      "SELECT id FROM bahan_bacaan WHERE id = ? AND user_id = ?",
      [bacaanCheck.value, userId],
    );
    if (bacaanRows.length === 0) {
      return res.status(403).json({
        status: "error",
        message:
          "Bahan bacaan tidak valid atau Anda tidak memiliki hak akses",
      });
    }

    const statusFinal = VALID_STATUS_TARGET.includes(status_target)
      ? status_target
      : "Sedang Berjalan";

    const [result] = await dbPool.query(
      "INSERT INTO target_baca (user_id, bacaan_id, target_halaman, deadline, status_target) VALUES (?, ?, ?, ?, ?)",
      [
        userId,
        bacaanCheck.value,
        halCheck.value,
        deadlineCheck.value,
        statusFinal,
      ],
    );

    res.status(201).json({
      status: "success",
      message: "Target baca berhasil ditetapkan",
      data: {
        id: result.insertId,
        user_id: userId,
        bacaan_id: bacaanCheck.value,
        target_halaman: halCheck.value,
        deadline: deadlineCheck.value,
        status_target: statusFinal,
      },
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// PUT /api/target/:id
async function updateTarget(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(req.params.id, "ID target");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const { bacaan_id, target_halaman, deadline, status_target } =
      req.body || {};

    const halCheck = parseStrictPositiveInt(target_halaman, "Target halaman");
    if (halCheck.error) {
      return res.status(400).json({ status: "error", message: halCheck.error });
    }

    const deadlineCheck = validateRequiredIsoDate(deadline, "Tenggat waktu");
    if (deadlineCheck.error) {
      return res
        .status(400)
        .json({ status: "error", message: deadlineCheck.error });
    }

    const statusFinal = VALID_STATUS_TARGET.includes(status_target)
      ? status_target
      : "Sedang Berjalan";

    let sql =
      "UPDATE target_baca SET target_halaman = ?, deadline = ?, status_target = ?";
    const params = [halCheck.value, deadlineCheck.value, statusFinal];

    if (bacaan_id !== undefined && bacaan_id !== null && bacaan_id !== "") {
      const bacaanCheck = parseStrictPositiveInt(bacaan_id, "Bahan bacaan");
      if (bacaanCheck.error) {
        return res
          .status(400)
          .json({ status: "error", message: bacaanCheck.error });
      }
      const [bacaanRows] = await dbPool.query(
        "SELECT id FROM bahan_bacaan WHERE id = ? AND user_id = ?",
        [bacaanCheck.value, userId],
      );
      if (bacaanRows.length === 0) {
        return res.status(403).json({
          status: "error",
          message: "Bahan bacaan tidak valid atau bukan milik Anda",
        });
      }
      sql += ", bacaan_id = ?";
      params.push(bacaanCheck.value);
    }

    sql += " WHERE id = ? AND user_id = ?";
    params.push(idCheck.value, userId);

    const [result] = await dbPool.query(sql, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Target baca tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Target baca berhasil diperbarui",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// DELETE /api/target/:id
async function deleteTarget(req, res) {
  try {
    const userId = req.user.id;
    const idCheck = parseStrictPositiveInt(req.params.id, "ID target");
    if (idCheck.error) {
      return res.status(400).json({ status: "error", message: idCheck.error });
    }

    const [result] = await dbPool.query(
      "DELETE FROM target_baca WHERE id = ? AND user_id = ?",
      [idCheck.value, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "Target baca tidak ditemukan atau bukan milik Anda",
      });
    }

    res.json({
      status: "success",
      message: "Target baca berhasil dihapus",
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

module.exports = {
  getTargetList,
  createTarget,
  updateTarget,
  deleteTarget,
};
