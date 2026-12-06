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

alter table public.profiles enable row level security;
alter table public.records  enable row level security;
alter table public.friends  enable row level security;

-- Giriş yapmış herkes profilleri ve rafları görebilir; herkes sadece kendisininkini değiştirir.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles write own" on public.profiles;
create policy "profiles write own" on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "records read" on public.records;
create policy "records read" on public.records for select to authenticated using (true);
drop policy if exists "records write own" on public.records;
create policy "records write own" on public.records for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "friends read own" on public.friends;
create policy "friends read own" on public.friends for select to authenticated using (follower = auth.uid() or followee = auth.uid());
drop policy if exists "friends write own" on public.friends;
create policy "friends write own" on public.friends for all to authenticated using (follower = auth.uid()) with check (follower = auth.uid());

-- Kapak fotoğrafları: herkes görebilir, herkes sadece kendi klasörüne yükler
insert into storage.buckets (id, name, public) values ('covers', 'covers', true)
on conflict (id) do nothing;
drop policy if exists "covers write own" on storage.objects;
create policy "covers write own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "covers update own" on storage.objects;
create policy "covers update own" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "covers delete own" on storage.objects;
create policy "covers delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);

-- Kullanıcının kendi hesabını silebilmesi (uygulamadaki "Hesabımı sil")
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- Tablolara erişim izni (yeni Supabase projelerinde tablolar otomatik açılmıyor olabilir)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.records, public.friends to authenticated;
