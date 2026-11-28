const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const dbPool = require("../config/db");
const { JWT_SECRET, JWT_REFRESH_SECRET } = require("../config/env");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signTokens(userId, email) {
  const accessToken = jwt.sign({ id: userId, email }, JWT_SECRET, {
    expiresIn: "1h",
  });
  const refreshToken = jwt.sign({ id: userId, email }, JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });
  return { accessToken, refreshToken };
}

// POST /api/auth/register
async function register(req, res) {
  try {
    const { nama, email, password } = req.body;

    if (!nama || !email || !password) {
      return res
        .status(400)
        .json({ status: "error", message: "Semua kolom wajib diisi" });
    }

    const cleanEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res
        .status(400)
        .json({ status: "error", message: "Format email tidak valid" });
    }

    if (password.trim().length < 6) {
      return res
        .status(400)
        .json({ status: "error", message: "Kata sandi minimal 6 karakter" });
    }

    const [existing] = await dbPool.query(
      "SELECT id FROM users WHERE email = ?",
      [cleanEmail],
    );
    if (existing.length > 0) {
      return res
        .status(409)
        .json({ status: "error", message: "Email sudah terdaftar" });
    }

    const hashedPassword = await bcrypt.hash(password.trim(), 10);
    const [result] = await dbPool.query(
      "INSERT INTO users (nama, email, password) VALUES (?, ?, ?)",
      [nama.trim(), cleanEmail, hashedPassword],
    );

    const userId = result.insertId;
    const { accessToken, refreshToken } = signTokens(userId, cleanEmail);

    await dbPool.query("UPDATE users SET refresh_token = ? WHERE id = ?", [
      refreshToken,
      userId,
    ]);

    res.status(201).json({
      status: "success",
      message: "Registrasi berhasil",
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: userId,
        nama: nama.trim(),
        email: cleanEmail,
        bio_belajar: "Semangat belajar dan membaca!",
      },
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ status: "error", message: "Email dan kata sandi wajib diisi" });
    }

    const [users] = await dbPool.query("SELECT * FROM users WHERE email = ?", [
      email.trim(),
    ]);
    if (users.length === 0) {
      return res
        .status(401)
        .json({ status: "error", message: "Email atau kata sandi salah" });
    }

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ status: "error", message: "Email atau kata sandi salah" });
    }

    const { accessToken, refreshToken } = signTokens(user.id, user.email);

    await dbPool.query("UPDATE users SET refresh_token = ? WHERE id = ?", [
      refreshToken,
      user.id,
    ]);

    res.json({
      status: "success",
      message: "Login berhasil",
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        bio_belajar: user.bio_belajar,
      },
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/auth/refresh
async function refresh(req, res) {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res
        .status(400)
        .json({ status: "error", message: "Refresh token wajib disertakan" });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, JWT_REFRESH_SECRET);
    } catch (_err) {
      return res
        .status(403)
        .json({ status: "error", message: "Refresh token tidak valid" });
    }

    const [users] = await dbPool.query(
      "SELECT id FROM users WHERE id = ? AND refresh_token = ?",
      [decoded.id, refresh_token],
    );
    if (users.length === 0) {
      return res
        .status(403)
        .json({ status: "error", message: "Sesi login telah berakhir" });
    }

    const newAccessToken = jwt.sign(
      { id: decoded.id, email: decoded.email },
      JWT_SECRET,
      { expiresIn: "1h" },
    );

    res.json({
      status: "success",
      access_token: newAccessToken,
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

// POST /api/auth/logout
async function logout(req, res) {
  try {
    await dbPool.query("UPDATE users SET refresh_token = NULL WHERE id = ?", [
      req.user.id,
    ]);
    res.json({ status: "success", message: "Berhasil keluar dari aplikasi" });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
}

module.exports = { register, login, refresh, logout };
