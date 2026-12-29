/**
 * POST /login  { mobile, pass }  → sets the HttpOnly "sid" cookie (demo mode: always ok, no cookie)
 * POST /logout                   → clears it
 */
import type { Route } from "../../app/http.ts";
import { loginName } from "../users/users.service.ts";

export const authRoutes: Route[] = [
  {
    method: "POST",
    path: "/login",
    public: true,
    async handle({ body, store, sessions, res, config, send }) {
      // Demo mode has no passwords: every request is the sample admin, so any login "works".
      if (config.demo) return send({ ok: true, demo: true });
      // body.mobile holds the mobile number or the Staff ID.
      const who = loginName(body.mobile);
      const key = "mobile" in who ? who.mobile : "staff:" + who.staffId;
      if (!(await sessions.tryLogin(key))) return send({ error: "Try again after ten minutes" }, 429);
      const id = await store.login(body.mobile, body.pass);
      if (!id) return send({ error: "Check login details" }, 401);
      await sessions.loginSucceeded(key);
      const sid = await sessions.start(id);
      res.setHeader(
        "Set-Cookie",
        "sid=" + sid + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800" + (config.secure ? "; Secure" : ""),
      );
      send({ ok: true });
    },
  },
  {
    method: "POST",
    path: "/logout",
    public: true,
    async handle({ sessions, token, res, send }) {
      await sessions.end(token);
      res.setHeader("Set-Cookie", "sid=; Path=/; Max-Age=0");
      send({ ok: true });
    },
  },
];
