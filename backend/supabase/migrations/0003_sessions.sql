-- Signed-in sessions and login tries, kept in the database (not in server memory), so the
-- backend can run as several short-lived copies (Vercel functions) and stay signed in.
-- Only a SHA-256 hash of each session token is stored.
create table if not exists sessions (token text primary key, user_id text not null, expires_at timestamptz not null);
create index if not exists sessions_user on sessions (user_id);
create table if not exists login_tries (key text not null, at timestamptz not null default now());
create index if not exists login_tries_key on login_tries (key, at);

alter table sessions enable row level security;
alter table login_tries enable row level security;

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on sessions, login_tries from %I', r);
    end if;
  end loop;
end $$;
