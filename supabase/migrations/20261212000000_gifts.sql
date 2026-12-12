-- Gifts are reachable only through create_gift/get_gift; the table itself is closed to clients.
create table public.gifts (
  id text primary key check (id ~ '^[A-Za-z0-9]{10}$'),
  content jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) <= 262144),
  created_at timestamptz not null default now()
);
alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;

create or replace function public.create_gift(content jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  new_id text;
  bytes bytea;
begin
  if create_gift.content is null or jsonb_typeof(create_gift.content) <> 'object' then
    raise exception 'gift content must be a JSON object' using errcode = '22023';
  end if;
  loop
    bytes := extensions.gen_random_bytes(10);
    new_id := '';
    for i in 0..9 loop
      new_id := new_id || substr(alphabet, (get_byte(bytes, i) % 62) + 1, 1);
    end loop;
    begin
      insert into public.gifts (id, content) values (new_id, create_gift.content);
      return new_id;
    exception when unique_violation then
      null; -- id collision: loop and draw a new one
    end;
  end loop;
end;
$$;

create or replace function public.get_gift(gift_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select g.content from public.gifts g where g.id = get_gift.gift_id;
$$;

revoke execute on function public.create_gift(jsonb) from public;
revoke execute on function public.get_gift(text) from public;
grant execute on function public.create_gift(jsonb) to anon, authenticated;
grant execute on function public.get_gift(text) to anon, authenticated;

-- Photos: public to read by exact URL, insert-only for clients, no listing (no select policy).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-photos', 'gift-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Anyone can upload gift photos"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'gift-photos');
