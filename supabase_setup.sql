-- Python 小學堂：Supabase 資料表與權限設定
-- 使用方式：Supabase 後台 → SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行（已建立的項目會略過或覆蓋）。

-- 1. 資料表 ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  class_name text not null default '',
  role text not null default 'student' check (role in ('student','teacher','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  unit_key text not null,                       -- 例如 "1-2" = 階段 2 的單元 3
  mcq_score int not null default 0,
  mcq_total int not null default 0,
  coding_solved int[] not null default '{}',    -- 已完成的程式題索引
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_key)
);

create table if not exists public.assignments (
  id bigint generated always as identity primary key,
  unit_key text not null,
  unit_label text not null,
  class_name text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.question_bank (
  id bigint generated always as identity primary key,
  stage text,
  unit_name text,
  payload jsonb not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. 輔助函式（避免 RLS 規則互相遞迴）-----------------------------------
create or replace function public.my_role() returns text
language sql security definer set search_path = public stable
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.my_class() returns text
language sql security definer set search_path = public stable
as $$ select class_name from public.profiles where id = auth.uid() $$;

-- 3. 註冊時自動建立個人資料（一律是學生）--------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, class_name, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'name', ''),
          coalesce(new.raw_user_meta_data->>'class_name', ''),
          'student')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- 4. 權限（Row Level Security）-------------------------------------------
alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.assignments enable row level security;
alter table public.question_bank enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
  using (id = auth.uid() or public.my_role() in ('teacher','admin'));

-- 本人可改姓名與班級，但不能改自己的身分
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = public.my_role());

-- 管理員可改任何人的身分
drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles for update to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

drop policy if exists "progress_select" on public.progress;
create policy "progress_select" on public.progress for select to authenticated
  using (user_id = auth.uid() or public.my_role() in ('teacher','admin'));
drop policy if exists "progress_insert" on public.progress;
create policy "progress_insert" on public.progress for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "progress_update" on public.progress;
create policy "progress_update" on public.progress for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "assign_select" on public.assignments;
create policy "assign_select" on public.assignments for select to authenticated
  using (public.my_role() in ('teacher','admin') or class_name = public.my_class());
drop policy if exists "assign_insert" on public.assignments;
create policy "assign_insert" on public.assignments for insert to authenticated
  with check (public.my_role() in ('teacher','admin'));
drop policy if exists "assign_delete" on public.assignments;
create policy "assign_delete" on public.assignments for delete to authenticated
  using (public.my_role() in ('teacher','admin'));

drop policy if exists "bank_select" on public.question_bank;
create policy "bank_select" on public.question_bank for select to authenticated using (true);
drop policy if exists "bank_insert" on public.question_bank;
create policy "bank_insert" on public.question_bank for insert to authenticated
  with check (public.my_role() in ('teacher','admin'));
drop policy if exists "bank_delete" on public.question_bank;
create policy "bank_delete" on public.question_bank for delete to authenticated
  using (public.my_role() = 'admin');


-- 4.5 授權給「已登入」使用者（新版 Supabase 專案需要明確授權，否則會出現 permission denied 42501）
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.profiles, public.progress, public.assignments, public.question_bank
  to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.my_role() to authenticated;
grant execute on function public.my_class() to authenticated;

-- 補建在建立觸發器之前就註冊的帳號的個人資料
insert into public.profiles (id, name, class_name, role)
select id, coalesce(raw_user_meta_data->>'name',''), coalesce(raw_user_meta_data->>'class_name',''), 'student'
from auth.users
on conflict (id) do nothing;

-- 5. 設定第一位管理員 ----------------------------------------------------
-- 先用網站「註冊」建立你自己的帳號，再把下面的 email 換成你的信箱，
-- 取消註解（刪掉開頭的 --）後單獨執行這一行：
-- update public.profiles set role = 'admin'
--   where id = (select id from auth.users where email = 'your@email.com');
