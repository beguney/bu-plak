-- BuPlak: kapak tanıma için günlük kullanım sınırı
create table if not exists public.plak_ai_usage (
  user_id uuid not null,
  day date not null default current_date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.plak_ai_usage enable row level security;

create or replace function public.plak_ai_hit(uid uuid, max_per_day int)
returns boolean language plpgsql security definer set search_path = public as $$
declare c int;
begin
  insert into plak_ai_usage(user_id, day, n) values (uid, current_date, 1)
  on conflict (user_id, day) do update set n = plak_ai_usage.n + 1
  returning n into c;
  return c <= max_per_day;
end $$;
revoke all on function public.plak_ai_hit(uuid, int) from public, anon, authenticated;
