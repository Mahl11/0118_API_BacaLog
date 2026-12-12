const MAX_INT_32 = 2147483647;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const STRICT_POSITIVE_INT_REGEX = /^\d+$/;

/**
 * Mengambil string query secara aman agar query array Express (?search[]=a) tidak memicu TypeError.
 */
function safeQueryString(raw) {
  return typeof raw === "string" ? raw : "";
}

/**
 * Validasi string wajib diisi, tidak hanya spasi, dan tidak melebihi batas kolom MySQL.
 */
function validateRequiredText(raw, fieldLabel, maxLength = null) {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { error: `${fieldLabel} wajib diisi` };
  }
  const trimmed = raw.trim();
  if (maxLength !== null && trimmed.length > maxLength) {
    return { error: `${fieldLabel} maksimal ${maxLength} karakter` };
  }
  return { value: trimmed };
}

/**
 * Validasi string opsional; mengembalikan null bila kosong/null, dan memeriksa batas panjang bila ada.
 */
function validateOptionalText(raw, fieldLabel, maxLength = null) {
  if (raw === undefined || raw === null) {
    return { value: null };
  }
  if (typeof raw !== "string") {
    return { error: `${fieldLabel} harus berupa teks` };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { value: null };
  }
  if (maxLength !== null && trimmed.length > maxLength) {
    return { error: `${fieldLabel} maksimal ${maxLength} karakter` };
  }
  return { value: trimmed };
}

/**
 * Parsing bilangan bulat positif ketat (menolak "123abc", desimal, negatif, 0, dan overflow INT MySQL).
 */
function parseStrictPositiveInt(raw, fieldLabel) {
  if (raw === undefined || raw === null) {
    return { error: `${fieldLabel} wajib diisi` };
  }

  let normalized;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
      return { error: `${fieldLabel} harus berupa bilangan bulat positif` };
    }
    normalized = String(raw);
  } else if (typeof raw === "string") {
    normalized = raw.trim();
    if (normalized.length === 0) {
      return { error: `${fieldLabel} wajib diisi` };
    }
  } else {
    return { error: `${fieldLabel} harus berupa angka bulat positif` };
  }

  if (!STRICT_POSITIVE_INT_REGEX.test(normalized)) {
    return { error: `${fieldLabel} hanya boleh berisi angka bulat positif` };
  }

  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed) || parsed > MAX_INT_32) {
    return {
      error: `${fieldLabel} terlalu besar (maksimal ${MAX_INT_32})`,
    };
  }
  if (parsed <= 0) {
    return { error: `${fieldLabel} harus lebih dari 0` };
  }

  return { value: parsed };
}

/**
 * Memeriksa keabsahan format YYYY-MM-DD dan eksistensi tanggal pada kalender (termasuk tahun kabisat).
 */
function isValidIsoDate(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) return false;

  const [yearStr, monthStr, dayStr] = trimmed.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() + 1 === month &&
    utcDate.getUTCDate() === day
  );
}

function validateRequiredIsoDate(raw, fieldLabel) {
  const textCheck = validateRequiredText(raw, fieldLabel, 20);
  if (textCheck.error) return textCheck;
  if (!isValidIsoDate(textCheck.value)) {
    return {
      error: `Format ${fieldLabel.toLowerCase()} harus YYYY-MM-DD dan valid di kalender`,
    };
  }
  return { value: textCheck.value };
}

function validateOptionalIsoDate(raw, fieldLabel) {
  const textCheck = validateOptionalText(raw, fieldLabel, 20);
  if (textCheck.error) return textCheck;
  if (textCheck.value !== null && !isValidIsoDate(textCheck.value)) {
    return {
      error: `Format ${fieldLabel.toLowerCase()} harus YYYY-MM-DD dan valid di kalender`,
    };
  }
  return { value: textCheck.value };
}

function validateEmail(raw) {
  const textCheck = validateRequiredText(raw, "Email", 100);
  if (textCheck.error) return textCheck;
  if (!EMAIL_REGEX.test(textCheck.value)) {
    return { error: "Format email tidak valid" };
  }
  return { value: textCheck.value };
}

function validatePassword(raw, fieldLabel = "Kata sandi") {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { error: `${fieldLabel} wajib diisi` };
  }
  const trimmed = raw.trim();
  if (trimmed.length < 6) {
    return { error: `${fieldLabel} minimal 6 karakter` };
  }
  if (trimmed.length > 100) {
    return { error: `${fieldLabel} maksimal 100 karakter` };
  }
  return { value: trimmed };
}

module.exports = {
  MAX_INT_32,
  safeQueryString,
  validateRequiredText,
  validateOptionalText,
  parseStrictPositiveInt,
  isValidIsoDate,
  validateRequiredIsoDate,
  validateOptionalIsoDate,
  validateEmail,
  validatePassword,
};
