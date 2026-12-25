/** Common database connection errors → what to do (used by the server and the scripts). */
/** A short, friendly hint for common connection errors (never includes the connection string). */
export function dbErrorHint(e: unknown, provider: string): string {
  const err = e as { code?: string; message?: string };
  const msg = err.message ?? "";
  if (/password authentication failed/i.test(msg))
    return "Wrong database password in DATABASE_URL (Supabase Dashboard → Project Settings → Database → Reset database password).";
  if (/tenant or user not found/i.test(msg))
    return "The pooler does not know this user/project. Copy the whole Session pooler string again (user must be postgres.<project-ref>, and the region host must match).";
  if (err.code === "ENOTFOUND" || /getaddrinfo/i.test(msg))
    return "The database host name was not found. Check the host in DATABASE_URL and your internet connection.";
  if (err.code === "ENETUNREACH" || err.code === "EHOSTUNREACH")
    return "The database cannot be reached from this network (Supabase's Direct connection is IPv6 only). Use the Session pooler string.";
  if (err.code === "ECONNREFUSED")
    return provider === "local" ? "PostgreSQL is not running on this computer." : "The database refused the connection. Check host and port 5432.";
  if (/timeout/i.test(msg)) return "The database did not answer in time. Check the host, port 5432 and your internet connection.";
  if (/certificate|SSL|TLS/i.test(msg)) return "SSL problem. Keep DATABASE_SSL=true and remove ?sslmode=… from DATABASE_URL, or check DATABASE_SSL_CA.";
  return "";
}
