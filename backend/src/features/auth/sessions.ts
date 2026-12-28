/**
 * Signed-in sessions and the login rate limit (8 tries per mobile per 10 minutes).
 * Kept in the database (tables "sessions" and "login_tries"), not in memory, so several copies
 * of the backend (e.g. Vercel functions) share them and a restart does not sign anyone out.
 * The cookie holds a random token; the database holds only its SHA-256 hash.
 */
import { createHash, randomBytes } from "node:crypto";
import type { Db } from "../../shared/database.ts";

const SESSION_HOURS = 8;
const ATTEMPT_MINUTES = 10;
const MAX_ATTEMPTS = 8;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export class Sessions {
  private readonly db: Db;
  constructor(db: Db) {
    this.db = db;
  }

  /** Creates a session for user `id` and returns its token (for the "sid" cookie). */
  async start(id: string) {
    const token = randomBytes(32).toString("hex");
    await this.db.run(
      `insert into sessions(token, user_id, expires_at) values(?, ?, now() + interval '${SESSION_HOURS} hours')`,
      [hash(token), id],
    );
    // Housekeeping: drop expired sessions and old login tries.
    await this.db.run("delete from sessions where expires_at < now()");
    await this.db.run(`delete from login_tries where at < now() - interval '${ATTEMPT_MINUTES} minutes'`);
    return token;
  }

  /** The user id of a valid (not expired) session, else "". */
  async userOf(token: string) {
    if (!token) return "";
    const row = await this.db.one<{ user_id: string }>(
      "select user_id from sessions where token=? and expires_at > now()",
      [hash(token)],
    );
    return row?.user_id || "";
  }

  async end(token: string) {
    if (token) await this.db.run("delete from sessions where token=?", [hash(token)]);
  }

  /** Signs a user out everywhere (after their account was changed). */
  async endAllFor(userId: string) {
    await this.db.run("delete from sessions where user_id=?", [userId]);
  }

  /** Records a login try. Returns false when there were too many recently. */
  async tryLogin(key: string) {
    const row = await this.db.one<{ n: string | number }>(
      `select count(*) as n from login_tries where key=? and at > now() - interval '${ATTEMPT_MINUTES} minutes'`,
      [key],
    );
    if (Number(row?.n || 0) >= MAX_ATTEMPTS) return false;
    await this.db.run("insert into login_tries(key) values(?)", [key]);
    return true;
  }

  async loginSucceeded(key: string) {
    await this.db.run("delete from login_tries where key=?", [key]);
  }
}
