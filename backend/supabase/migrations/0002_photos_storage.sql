-- 0002: photos move to Supabase Storage. The database keeps only where the file is.
--   path        file in the bucket, e.g. orders/2026/12/<id>.jpg (null for old rows that still hold bytes)
--   size        file size in bytes
--   created_at  when the photo was saved
-- `jpg` becomes optional: old rows keep their bytes until `npm run migrate:apply` moves them,
-- and GET /photo/:id still serves those bytes in the meantime.
alter table photos add column if not exists path text;
alter table photos add column if not exists size integer;
alter table photos add column if not exists created_at timestamptz not null default now();
alter table photos alter column jpg drop not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'photos_jpg_or_path' and conrelid = 'photos'::regclass
  ) then
    alter table photos add constraint photos_jpg_or_path check (jpg is not null or path is not null);
  end if;
end $$;
