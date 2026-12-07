-- Plak Rafım: Supabase veritabanı kurulumu
-- Supabase panelinde SQL Editor > New query'ye yapıştırıp Run'a bas. Bir kere çalıştırman yeterli.

-- Kullanıcı profilleri (kullanıcı adı ile arkadaş bulmak için)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_.]{3,24}$'),
  display_name text,
  created_at timestamptz not null default now()
);

-- Plaklar: her plak, sahibinin hesabında bir satır
create table if not exists public.records (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  cover_path text,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Arkadaşlar: "follower", "followee"yi raflarına ekledi
create table if not exists public.friends (
  follower uuid not null references auth.users(id) on delete cascade,
  followee uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

-- Sadece gerçek hesaplar (kapak tanıma için açılan misafir oturumları değil)
create or replace function public.is_member() returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
$$;
grant execute on function public.is_member() to authenticated, anon;

-- Özel bilgiler (alış fiyatı, nereden, notlar): yalnızca sahibi görür
create table if not exists public.records_private (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  primary key (user_id, id)
);
alter table public.records_private enable row level security;
drop policy if exists "private own" on public.records_private;
create policy "private own" on public.records_private for all to authenticated
  using (user_id = auth.uid() and public.is_member()) with check (user_id = auth.uid() and public.is_member());

alter table public.friends add column if not exists approved boolean not null default false;
alter table public.profiles enable row level security;
alter table public.records  enable row level security;
alter table public.friends  enable row level security;

-- Giriş yapmış herkes profilleri ve rafları görebilir; herkes sadece kendisininkini değiştirir.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (public.is_member());
drop policy if exists "profiles write own" on public.profiles;
create policy "profiles write own" on public.profiles for all to authenticated using (id = auth.uid() and public.is_member()) with check (id = auth.uid() and public.is_member());

drop policy if exists "records read" on public.records;
-- Raflar: sahibine ve onaylanmış arkadaşlara açık (istek bir taraftan gelir, onaylanınca iki taraf da görür)
create or replace function public.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f where f.approved
    and ((f.follower = auth.uid() and f.followee = other) or (f.follower = other and f.followee = auth.uid())));
$$;
revoke all on function public.is_friend(uuid) from public, anon;
grant execute on function public.is_friend(uuid) to authenticated;
create policy "records read" on public.records for select to authenticated
  using (public.is_member() and (user_id = auth.uid() or public.is_friend(user_id)));
drop policy if exists "records write own" on public.records;
create policy "records write own" on public.records for all to authenticated using (user_id = auth.uid() and public.is_member()) with check (user_id = auth.uid() and public.is_member());

drop policy if exists "friends read own" on public.friends;
create policy "friends read own" on public.friends for select to authenticated using ((follower = auth.uid() or followee = auth.uid()) and public.is_member());
drop policy if exists "friends write own" on public.friends;
drop policy if exists "friends request" on public.friends;
create policy "friends request" on public.friends for insert to authenticated
  with check (follower = auth.uid() and approved = false and public.is_member());
drop policy if exists "friends approve" on public.friends;
create policy "friends approve" on public.friends for update to authenticated
  using (followee = auth.uid() and public.is_member()) with check (followee = auth.uid());
drop policy if exists "friends remove" on public.friends;
create policy "friends remove" on public.friends for delete to authenticated
  using ((follower = auth.uid() or followee = auth.uid()) and public.is_member());

-- Kapak fotoğrafları: herkes görebilir, herkes sadece kendi klasörüne yükler
insert into storage.buckets (id, name, public) values ('covers', 'covers', true)
on conflict (id) do nothing;
drop policy if exists "covers write own" on storage.objects;
create policy "covers write own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
-- yeniden yüklerken (upsert) depo kendi dosyanı okuyabilmeli
drop policy if exists "covers read own" on storage.objects;
create policy "covers read own" on storage.objects for select to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists "covers update own" on storage.objects;
create policy "covers update own" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());
drop policy if exists "covers delete own" on storage.objects;
create policy "covers delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text and public.is_member());

-- Kullanıcının kendi hesabını silebilmesi (uygulamadaki "Hesabımı sil")
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- Tablolara erişim izni (yeni Supabase projelerinde tablolar otomatik açılmıyor olabilir)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.records, public.friends, public.records_private to authenticated;

-- Plak kaydedilirken özel alanlar herkese açık satırdan ayrılıp sahibine özel tabloya gider
create or replace function public.records_split() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.data ?| array['price','from','notes'] then
    insert into public.records_private (user_id, id, data)
    values (new.user_id, new.id, jsonb_strip_nulls(jsonb_build_object('price', new.data->'price', 'from', new.data->'from', 'notes', new.data->'notes')))
    on conflict (user_id, id) do update set data = excluded.data;
    new.data := new.data - 'price' - 'from' - 'notes';
  end if;
  return new;
end $$;
drop trigger if exists records_split on public.records;
create trigger records_split before insert or update on public.records
  for each row execute function public.records_split();

create or replace function public.records_unprivate() returns trigger
language plpgsql set search_path = '' as $$
begin
  delete from public.records_private where user_id = old.user_id and id = old.id;
  return old;
end $$;
drop trigger if exists records_unprivate on public.records;
create trigger records_unprivate after delete on public.records
  for each row execute function public.records_unprivate();

-- Daha önce kaydedilmiş plaklardaki özel alanları taşı
update public.records set data = data where data ?| array['price','from','notes'];
