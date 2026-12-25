/**
 * Signed-in sessions (kept in memory: a server restart signs everyone out),
 * and the login rate limit (8 tries per mobile per 10 minutes).
 */
import { randomBytes } from "node:crypto";

const SESSION_MS = 8 * 3600000; // 8 hours
const ATTEMPT_WINDOW_MS = 600000; // 10 minutes
const MAX_ATTEMPTS = 8;

export class Sessions {
  private byToken = new Map<string, { id: string; end: number }>();
  private attempts = new Map<string, number[]>();

  /** Creates a session for user `id` and returns its token (for the "sid" cookie). */
  start(id: string) {
    const token = randomBytes(32).toString("hex");
    this.byToken.set(token, { id, end: Date.now() + SESSION_MS });
    return token;
  }

  /** The user id of a valid (not expired) session, else "". */
  userOf(token: string) {
    const s = this.byToken.get(token);
    return s && s.end > Date.now() ? s.id : "";
  }

  end(token: string) {
    this.byToken.delete(token);
  }

  /** Signs a user out everywhere (after their account was changed). */
  endAllFor(userId: string) {
    for (const [k, v] of this.byToken) if (v.id === userId) this.byToken.delete(k);
  }

  /** Records a login try. Returns false when there were too many recently. */
  tryLogin(key: string) {
    const recent = (this.attempts.get(key) || []).filter((t) => Date.now() - t < ATTEMPT_WINDOW_MS);
    if (recent.length >= MAX_ATTEMPTS) return false;
    this.attempts.set(key, [...recent, Date.now()]);
    return true;
  }

  loginSucceeded(key: string) {
    this.attempts.delete(key);
  }
}
