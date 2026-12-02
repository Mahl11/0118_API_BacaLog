const assert = require("assert");
const http = require("http");
const app = require("../src/app");
const dbPool = require("../src/config/db");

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
