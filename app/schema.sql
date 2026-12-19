-- Dhoha — paste ONCE into Supabase › SQL Editor › Run.
-- One table, the journal. It can only grow: no update, no delete, for anyone.
-- The server (not the browser) sets the number, the time, the author and the SHA-256 seal.

create table if not exists staff (
  user_id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null default 'staff' check (role in ('owner','staff','backup'))  -- backup = read-only login for the nightly copy
);

-- For a database created before the 'backup' role existed:
alter table staff drop constraint if exists staff_role_check;
alter table staff add constraint staff_role_check check (role in ('owner','staff','backup'));

create table if not exists journal (
  n bigint primary key,
  ts bigint not null,            -- milliseconds since 1970, server clock
  "by" uuid not null,
  type text not null check (type in ('service','patient','appt','status','pay','expense','reverse','stock','count','close','ack','login')),
  d text not null check (length(d) < 4000),  -- JSON kept as text so the browser can re-check the seal byte for byte
  prev text not null,
  h text not null
);

create or replace function my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from staff where user_id = auth.uid() $$;

create or replace function journal_seal() returns trigger
language plpgsql security definer set search_path = public as $$
declare last journal; j jsonb := new.d::jsonb; ok boolean;
  num constant text := 'number';
begin
  perform pg_advisory_xact_lock(7411);  -- one writer at a time: no shared numbers, no forked chain
  select * into last from journal order by n desc limit 1;
  new.n := coalesce(last.n, 0) + 1;
  new.ts := floor(extract(epoch from clock_timestamp()) * 1000);
  new."by" := auth.uid();
  new.prev := coalesce(last.h, 'genesis');
  ok := case new.type
    when 'pay' then jsonb_typeof(j->'amount') = num and (j->>'amount')::numeric >= 0
      and j->>'method' in ('cash','ccp','bm') and jsonb_typeof(j->'service') = 'string'
    when 'expense' then jsonb_typeof(j->'amount') = num and (j->>'amount')::numeric >= 0
      and j->>'method' in ('cash','ccp') and length(j->>'label') > 0
    when 'patient' then length(j->>'id') > 0 and length(j->>'name') > 0
    when 'appt' then length(j->>'id') > 0 and jsonb_typeof(j->'patient') = 'string'
      and jsonb_typeof(j->'service') = 'string' and jsonb_typeof(j->'at') = num
    when 'status' then jsonb_typeof(j->'appt') = 'string' and j->>'status' in ('came','noshow','cancel')
    when 'service' then length(j->>'id') > 0 and (j->'price' is null or (jsonb_typeof(j->'price') = num and (j->>'price')::numeric >= 0))
    when 'stock' then jsonb_typeof(j->'service') = 'string' and jsonb_typeof(j->'qty') = num
    when 'count' then jsonb_typeof(j->'service') = 'string' and jsonb_typeof(j->'counted') = num and (j->>'counted')::numeric >= 0
    -- a till can only be closed for today (Algeria time), so nobody "closes" a future day in advance
    when 'close' then j->>'day' = to_char(now() at time zone 'Africa/Algiers', 'YYYY-MM-DD')
      and jsonb_typeof(j->'counted') = num and (j->>'counted')::numeric >= 0
    when 'reverse' then jsonb_typeof(j->'ref') = num and length(trim(j->>'reason')) >= 3
    when 'ack' then length(j->>'key') > 0
    else true end;
  if ok is not true then raise exception 'invalid % entry', new.type; end if;
  new.h := encode(sha256(convert_to(new.prev || new.n || '|' || new.ts || '|' || new."by" || '|' || new.type || '|' || new.d, 'UTF8')), 'hex');
  return new;
end $$;

create or replace function journal_frozen() returns trigger language plpgsql as
$$ begin raise exception 'the journal is append-only'; end $$;

drop trigger if exists journal_seal on journal;
create trigger journal_seal before insert on journal for each row execute function journal_seal();
drop trigger if exists journal_frozen on journal;
create trigger journal_frozen before update or delete on journal for each row execute function journal_frozen();
drop trigger if exists journal_no_truncate on journal;
create trigger journal_no_truncate before truncate on journal for each statement execute function journal_frozen();

alter table staff enable row level security;
alter table journal enable row level security;
drop policy if exists staff_read on staff;
drop policy if exists journal_read on journal;
drop policy if exists journal_add on journal;
create policy staff_read on staff for select to authenticated using (my_role() is not null);
create policy journal_read on journal for select to authenticated using (my_role() is not null);
-- Staff cannot change prices or stock, and cannot mark an alert as seen: only the owner can.
create policy journal_add on journal for insert to authenticated with check (
  my_role() = 'owner' or (my_role() = 'staff' and type in ('patient','appt','status','pay','expense','reverse','close','login')));

revoke all on staff, journal from anon, authenticated;
grant select on staff to authenticated;
grant select, insert on journal to authenticated;
grant execute on function my_role() to authenticated;

-- After creating the accounts (Authentication › Users › Add user), run with the real e-mails:
-- insert into staff (user_id, name, role) select id, 'الدكتورة شريفة', 'owner' from auth.users where email = 'EMAIL_DOCTOR';
-- insert into staff (user_id, name, role) select id, 'موظفة الاستقبال', 'staff' from auth.users where email = 'EMAIL_STAFF';
-- Nightly copy (optional, see README): create a third user, then:
-- insert into staff (user_id, name, role) select id, 'backup', 'backup' from auth.users where email = 'EMAIL_BACKUP';
