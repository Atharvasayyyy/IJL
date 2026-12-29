-- Staff ID: a short login name per user (e.g. ADM01), used instead of or with the mobile number.
-- Stored in capitals; unique when set. Existing users get one from their role: ADM, CNT, WRK, VWR + 01, 02…
alter table users add column if not exists staff_id text not null default '';
create unique index if not exists users_staff_id on users (staff_id) where staff_id <> '';

update users u
set staff_id = p.prefix || lpad(p.n::text, 2, '0')
from (
  select id,
    case role when 'Admin' then 'ADM' when 'Counter' then 'CNT' when 'Workshop' then 'WRK' else 'VWR' end as prefix,
    row_number() over (partition by role order by name, id) as n
  from users
  where staff_id = ''
) p
where u.id = p.id;
