import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { once } from "node:events";
import type { ChildProcess } from "node:child_process";

/** Waits for the server's "IJPL CRM API · …" line (it first connects to and fills the database). */
async function ready(child: ChildProcess) {
  let out = "";
  for await (const chunk of child.stdout!) {
    out += chunk;
    if (out.includes("IJPL CRM API")) return;
  }
  throw Error("Server stopped: " + out);
}
test(
  "password mode, origin protection, all five journeys, photos, logout and restart",
  { timeout: 60000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "sample-workshop-"));
    const mobile = "0000000000",
      pass = randomUUID(),
      port = String(31000 + Math.floor(Math.random() * 20000));
    const url = "http://127.0.0.1:" + port;
    function start() {
      const child = spawn(
        process.execPath,
        ["--experimental-strip-types", resolve("src/server.ts")],
        {
          cwd: dir,
          env: { PORT: port, ADMIN_MOBILE: mobile, ADMIN_PASSWORD: pass, DATABASE_URL: "pglite:" + join(dir, "db") },
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      t.after(() => {
        if (child.exitCode === null && !child.killed) child.kill();
      });
      return child;
    }
    let child = start(),
      cookie = "";
    await ready(child);
    async function request(path: string, body?: unknown, origin = url) {
      const r = await fetch(
        url + path,
        body
          ? {
              method: "POST",
              headers: {
                origin,
                cookie,
                "x-workshop": "1",
                "content-type": "application/json",
              },
              body: JSON.stringify(body),
            }
          : { headers: { cookie } },
      );
      if (path === "/login" && r.ok)
        cookie = r.headers.get("set-cookie")!.split(";")[0]!;
      return r;
    }
    async function write(action: string, b: object) {
      const res = await request("/action/" + action, {
        ...b,
        request: randomUUID(),
      });
      const data = await res.json();
      assert.equal(res.status, 200, JSON.stringify(data));
      return data.id;
    }
    assert.equal((await request("/desk")).status, 401);
    assert.equal(
      (await request("/login", { mobile, pass }, "https://untrusted.invalid"))
        .status,
      403,
    );
    assert.equal((await request("/login", { mobile, pass })).status, 200);
    const image = await QRCode.toDataURL("design");
    const item = await write("directory.save", { kind: "Item", name: "Studs" });
    for (const type of ["gold", "beads", "silver", "retail", "wholesale"]) {
      const no = await write("orders.book", {
        type,
        name: "Test",
        mobile: "0000000001",
        weight: "2.123",
        touch: "91.60",
        owner: "Customer",
        version: 1,
        image,
        kind: "New",
        item: type === "wholesale" ? item : "",
      });
      let rev = 1;
      for (let i = 0; i < (type === "gold" ? 4 : 5); i++) {
        for (const op of ["issue", "receive"])
          await write("orders.move", { no, op, rev: rev++ });
      }
      await write("orders.move", {
        no,
        op: "deliver",
        rev,
        reason: "Checked receipt",
      });
      assert.equal(
        (await request("/qr/" + no)).headers.get("content-type"),
        "image/png",
      );
    }
    const list = (await (await request("/desk")).json()).orders;
    assert.equal(list.length, 5);
    assert.ok(list.every((x: { delivered: string }) => x.delivered));
    assert.equal((await request("/photo/" + list[0].photo)).status, 200);
    await request("/logout", {});
    assert.equal((await request("/photo/" + list[0].photo)).status, 401);
    child.kill();
    await once(child, "exit");
    child = start();
    await ready(child);
    assert.equal((await request("/login", { mobile, pass })).status, 200);
    assert.equal((await (await request("/desk")).json()).orders.length, 5);
  },
);

test(
  "demo staff views use server permissions and hide contacts, payment fields and proof",
  { timeout: 60000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "roles-")),
      port = String(51000 + Math.floor(Math.random() * 9000)),
      url = "http://127.0.0.1:" + port;
    const child = spawn(
      process.execPath,
      ["--experimental-strip-types", resolve("src/server.ts"), "--demo"],
      { cwd: dir, env: { PORT: port, DATABASE_URL: "pglite:memory" }, stdio: ["ignore", "pipe", "inherit"] },
    );
    t.after(() => child.kill());
    await ready(child);
    for (const role of ["Viewer", "Workshop", "Counter", "Admin"]) {
      const headers = {
        "x-preview-role": role,
        "content-type": "application/json",
        "x-workshop": "1",
        origin: url,
      };
      const data = await (await fetch(url + "/desk", { headers })).json();
      assert.equal(data.me.role, role);
      const job = data.orders.find((o: any) => o.delivered);
      if (role === "Viewer" || role === "Workshop") {
        assert.equal(job.mobile, "");
        assert.equal(job.proof, "");
        assert.equal(job.charges, null);
        assert.ok(!JSON.stringify(data).includes("Sample collection slip"));
      } else assert.ok(job.mobile && job.proof);
      if (role !== "Admin") {
        assert.equal(data.users.length, 0);
        const r = await fetch(url + "/action/settings.save", {
          headers,
          method: "POST",
          body: JSON.stringify({ request: randomUUID() }),
        });
        assert.match((await r.json()).error, /Access denied/);
      }
    }
  },
);
