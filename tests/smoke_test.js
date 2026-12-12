const assert = require("assert");
const http = require("http");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const dbPool = require("../src/config/db");
const { JWT_SECRET } = require("../src/config/env");
const {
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
} = require("../src/utils/validators");

function collectRegisteredRoutes(expressApp) {
  const routes = [];
  const mainStack = expressApp._router ? expressApp._router.stack : [];
  for (const layer of mainStack) {
    if (layer.name === "router" && layer.handle && layer.handle.stack) {
      for (const sub of layer.handle.stack) {
        if (sub.route) {
          const methods = Object.keys(sub.route.methods).map((m) =>
            m.toUpperCase(),
          );
          routes.push({ methods, path: `/api${sub.route.path}` });
        } else if (sub.name === "router" && sub.handle && sub.handle.stack) {
          const prefixMatch = sub.regexp.source
            .replace("^\\", "")
            .replace("\\/?(?=\\/|$)", "")
            .replace(/\\\//g, "/");
          for (const leaf of sub.handle.stack) {
            if (leaf.route) {
              const methods = Object.keys(leaf.route.methods).map((m) =>
                m.toUpperCase(),
              );
              const suffix = leaf.route.path === "/" ? "" : leaf.route.path;
              routes.push({ methods, path: `/api${prefixMatch}${suffix}` });
            }
          }
        }
      }
    }
  }
  return routes;
}

async function runTests() {
  const server = await new Promise((resolve) => {
    const s = http.createServer(app);
    s.listen(0, "127.0.0.1", () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  let passed = 0;

  async function testCase(name, fn) {
    await fn();
    passed += 1;
    console.log(`[PASS] ${name}`);
  }

  try {
    await testCase("Terdaftar tepat 28 endpoint REST API BacaLog", async () => {
      const routes = collectRegisteredRoutes(app);
      assert.strictEqual(
        routes.length,
        28,
        `Diharapkan 28 route, ditemukan ${routes.length}`,
      );
    });

    await testCase(
      "GET /api/bacaan?kategori_id=1&status_baca=Sedang%20Dibaca tanpa token ditolak HTTP 401",
      async () => {
        const res = await fetch(
          `${baseUrl}/api/bacaan?kategori_id=1&status_baca=Sedang%20Dibaca`,
        );
        assert.strictEqual(res.status, 401);
      },
    );

    await testCase(
      "GET /api/bacaan?kategori_id=1&status_baca=Sedang%20Dibaca dengan Bearer token palsu ditolak HTTP 401",
      async () => {
        const res = await fetch(
          `${baseUrl}/api/bacaan?kategori_id=1&status_baca=Sedang%20Dibaca`,
          {
            headers: { Authorization: "Bearer token_palsu_123" },
          },
        );
        assert.strictEqual(res.status, 401);
      },
    );

    await testCase("GET /api/health mengembalikan status service JSON", async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.ok(
        res.status === 200 || res.status === 503,
        `Status health tidak terduga: ${res.status}`,
      );
      const body = await res.json();
      assert.strictEqual(body.service, "0118_API_BacaLog");
    });

    const protectedEndpoints = [
      "/api/profil",
      "/api/profil/fokus",
      "/api/dashboard/statistik",
      "/api/kategori",
      "/api/bacaan",
      "/api/progres",
      "/api/target",
    ];

    for (const ep of protectedEndpoints) {
      await testCase(`GET ${ep} tanpa token ditolak HTTP 401`, async () => {
        const res = await fetch(`${baseUrl}${ep}`);
        assert.strictEqual(res.status, 401);
      });

      await testCase(
        `GET ${ep} dengan Bearer token palsu ditolak HTTP 401`,
        async () => {
          const res = await fetch(`${baseUrl}${ep}`, {
            headers: { Authorization: "Bearer token_palsu_123" },
          });
          assert.strictEqual(res.status, 401);
        },
      );
    }

    await testCase("POST /api/auth/register validasi field kosong (400)", async () => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.strictEqual(res.status, 400);
    });

    await testCase(
      "POST /api/auth/register validasi email tidak valid (400)",
      async () => {
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: "Ilham",
            email: "email_tidak_valid",
            password: "password123",
          }),
        });
        assert.strictEqual(res.status, 400);
      },
    );

    await testCase(
      "POST /api/auth/register validasi password < 6 karakter (400)",
      async () => {
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: "Ilham",
            email: "ilham@example.com",
            password: "123",
          }),
        });
        assert.strictEqual(res.status, 400);
      },
    );

    await testCase("POST /api/auth/login validasi body kosong (400)", async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.strictEqual(res.status, 400);
    });

    await testCase(
      "POST /api/auth/refresh validasi token tidak valid (403)",
      async () => {
        const res = await fetch(`${baseUrl}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: "refresh_palsu" }),
        });
        assert.strictEqual(res.status, 403);
      },
    );

    await testCase("Endpoint tidak dikenal mengembalikan HTTP 404 JSON", async () => {
      const res = await fetch(`${baseUrl}/api/route-tidak-ada`);
      assert.strictEqual(res.status, 404);
      const body = await res.json();
      assert.strictEqual(body.status, "error");
    });

    await testCase(
      "Unit validator menolak spasi, non-string, dan batas karakter VARCHAR",
      async () => {
        assert.ok(validateRequiredText("   \t\n ", "Nama", 100).error);
        assert.ok(validateRequiredText(12345, "Nama", 100).error);
        assert.ok(validateRequiredText("A".repeat(101), "Nama", 100).error);
        assert.strictEqual(
          validateRequiredText("  Clean Code & UI/UX '26  ", "Judul", 150).value,
          "Clean Code & UI/UX '26",
        );
        assert.strictEqual(
          validateRequiredText("Belajar Kotlin 📚🔥", "Topik", 100).value,
          "Belajar Kotlin 📚🔥",
        );
        assert.strictEqual(validateOptionalText("   ", "Bio", 255).value, null);
        assert.ok(validateOptionalText("B".repeat(256), "Bio", 255).error);
        assert.strictEqual(safeQueryString(["array_injection"]), "");
      },
    );

    await testCase(
      "Unit validator angka ketat menolak huruf campur, desimal, 0, minus, dan overflow INT",
      async () => {
        assert.strictEqual(parseStrictPositiveInt(" 42 ", "Halaman").value, 42);
        assert.strictEqual(
          parseStrictPositiveInt(MAX_INT_32, "Halaman").value,
          MAX_INT_32,
        );
        assert.ok(parseStrictPositiveInt("123abc", "Halaman").error);
        assert.ok(parseStrictPositiveInt("12.5", "Halaman").error);
        assert.ok(parseStrictPositiveInt("-7", "Halaman").error);
        assert.ok(parseStrictPositiveInt("0", "Halaman").error);
        assert.ok(parseStrictPositiveInt("2147483648", "Halaman").error);
        assert.ok(parseStrictPositiveInt("9999999999", "Halaman").error);
        assert.ok(parseStrictPositiveInt(true, "Halaman").error);
      },
    );

    await testCase(
      "Unit validator tanggal ISO, email, dan password menolak input cacat",
      async () => {
        assert.strictEqual(isValidIsoDate("2024-02-29"), true);
        assert.strictEqual(isValidIsoDate("2026-02-29"), false);
        assert.strictEqual(isValidIsoDate("2026-02-30"), false);
        assert.ok(validateRequiredIsoDate("2026-13-01", "Tanggal baca").error);
        assert.strictEqual(
          validateOptionalIsoDate("   ", "Target selesai").value,
          null,
        );
        assert.ok(validateEmail("  ").error);
        assert.ok(validateEmail(`${"a".repeat(95)}@mail.com`).error);
        assert.ok(validatePassword("      ").error);
        assert.strictEqual(
          validatePassword(" P@ss w0rd!#123 ").value,
          "P@ss w0rd!#123",
        );
      },
    );

    const testAuthHeader = {
      Authorization: `Bearer ${jwt.sign({ id: 99999, email: "test@bacalog.local" }, JWT_SECRET, { expiresIn: "5m" })}`,
      "Content-Type": "application/json",
    };

    const invalidPayloadCases = [
      {
        name: "POST /api/auth/register menolak nama spasi saja dan karakter > 100 (400)",
        method: "POST",
        path: "/api/auth/register",
        headers: { "Content-Type": "application/json" },
        body: { nama: "   ", email: "ilham@example.com", password: "password123" },
      },
      {
        name: "POST /api/auth/register menolak nama > 100 karakter (400)",
        method: "POST",
        path: "/api/auth/register",
        headers: { "Content-Type": "application/json" },
        body: {
          nama: "N".repeat(101),
          email: "ilham@example.com",
          password: "password123",
        },
      },
      {
        name: "POST /api/auth/register menolak password hanya spasi (400)",
        method: "POST",
        path: "/api/auth/register",
        headers: { "Content-Type": "application/json" },
        body: { nama: "Ilham", email: "ilham@example.com", password: "        " },
      },
      {
        name: "POST /api/kategori menolak nama_topik spasi dan > 100 karakter (400)",
        method: "POST",
        path: "/api/kategori",
        headers: testAuthHeader,
        body: { nama_topik: "X".repeat(101), deskripsi: "Catatan <script>alert(1)</script>" },
      },
      {
        name: "PUT /api/kategori/abc menolak parameter ID non-angka (400)",
        method: "PUT",
        path: "/api/kategori/abc",
        headers: testAuthHeader,
        body: { nama_topik: "Kotlin" },
      },
      {
        name: "POST /api/bacaan menolak total_halaman campur huruf '123abc' (400)",
        method: "POST",
        path: "/api/bacaan",
        headers: testAuthHeader,
        body: {
          kategori_id: 1,
          judul: "Clean Architecture",
          penulis_sumber: "Robert Martin",
          total_halaman: "123abc",
        },
      },
      {
        name: "POST /api/bacaan menolak total_halaman overflow INT 9999999999 (400)",
        method: "POST",
        path: "/api/bacaan",
        headers: testAuthHeader,
        body: {
          kategori_id: 1,
          judul: "Clean Architecture",
          penulis_sumber: "Robert Martin",
          total_halaman: "9999999999",
        },
      },
      {
        name: "POST /api/progres menolak tanggal kalender invalid 2026-02-30 (400)",
        method: "POST",
        path: "/api/progres",
        headers: testAuthHeader,
        body: {
          bacaan_id: 1,
          tanggal_baca: "2026-02-30",
          halaman_dicapai: 15,
          ringkasan_materi: "Belajar validasi",
          target_harian: 20,
        },
      },
      {
        name: "POST /api/progres menolak target_harian huruf 'abc' (400)",
        method: "POST",
        path: "/api/progres",
        headers: testAuthHeader,
        body: {
          bacaan_id: 1,
          tanggal_baca: "2026-12-12",
          halaman_dicapai: 15,
          ringkasan_materi: "Belajar validasi",
          target_harian: "abc",
        },
      },
      {
        name: "POST /api/target menolak target_halaman <= 0 dan deadline invalid (400)",
        method: "POST",
        path: "/api/target",
        headers: testAuthHeader,
        body: {
          bacaan_id: 1,
          target_halaman: -10,
          deadline: "2026-12-29",
        },
      },
      {
        name: "PUT /api/profil menolak bio_belajar > 255 karakter (400)",
        method: "PUT",
        path: "/api/profil",
        headers: testAuthHeader,
        body: {
          nama: "Ilham Saputra",
          bio_belajar: "B".repeat(256),
        },
      },
      {
        name: "POST /api/profil/fokus menolak target_selesai tanggal tidak valid (400)",
        method: "POST",
        path: "/api/profil/fokus",
        headers: testAuthHeader,
        body: {
          fokus_materi: "Jetpack Compose",
          target_selesai: "2026-02-29",
        },
      },
    ];

    for (const tc of invalidPayloadCases) {
      await testCase(tc.name, async () => {
        const res = await fetch(`${baseUrl}${tc.path}`, {
          method: tc.method,
          headers: tc.headers,
          body: JSON.stringify(tc.body),
        });
        assert.strictEqual(res.status, 400);
        const body = await res.json();
        assert.strictEqual(body.status, "error");
        assert.ok(body.message && body.message.length > 0);
      });
    }

    console.log(`\nSeluruh ${passed} pengujian smoke test API BacaLog LULUS!`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await dbPool.end();
  }
}

runTests().catch((err) => {
  console.error("[FAIL]", err);
  process.exit(1);
});
