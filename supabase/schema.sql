-- ============================================================================
-- 论文团队分工与测评平台 · Supabase 数据库迁移脚本
-- 在 Supabase Dashboard → SQL Editor 中完整执行本脚本（可重复执行，幂等）。
-- 说明：Auth 用户由 Supabase Auth 自动管理（auth.users），
--       本脚本建立业务表并配置行级权限（RLS）。
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. 扩展：生成 UUID
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. users —— 用户（老师/学生）业务信息，与 auth.users 一对一（id = auth.users.id）
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id          uuid primary key references auth.users(id) on delete cascade,
  phone       text unique,                       -- 手机号（11 位，登录账号之一）
  name        text not null,                     -- 显示名（真实姓名）
  role        text not null check (role in ('teacher', 'member')),
  joined      boolean not null default false,    -- 是否已加入某团队
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. teams —— 团队（老师可创建多个团队）
-- ---------------------------------------------------------------------------
create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  join_code   text not null unique,              -- 6 位加入码
  mentor_id   uuid not null references public.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. team_members —— 成员与团队的归属关系
-- ---------------------------------------------------------------------------
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  user_id     uuid not null references public.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  unique (team_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 4. profiles —— 个人敏感信息（仅本人 + 所属团队老师可见）
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references public.users(id) on delete cascade,
  real_name   text,                              -- 真实姓名
  phone       text,                              -- 手机号
  email       text,                              -- 邮箱（找回密码）
  wechat      text,                              -- 微信号
  school      text,                              -- 学校全称
  student_no  text,                              -- 学号
  grade       text,                              -- 年级
  major       text,                              -- 专业
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. assessments —— 三层测评数据（能力/兴趣/协作），按用户隔离
-- ---------------------------------------------------------------------------
create table if not exists public.assessments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  layer        text not null check (layer in ('ability', 'interest', 'collab')),
  data         jsonb not null default '{}'::jsonb,  -- 作答明细 / 结果
  done         boolean not null default false,
  updated_at   timestamptz not null default now(),
  unique (user_id, layer)
);

-- ---------------------------------------------------------------------------
-- 6. imports —— Excel 导入记录
-- ---------------------------------------------------------------------------
create table if not exists public.imports (
  id           uuid primary key default gen_random_uuid(),
  team_id      uuid not null references public.teams(id) on delete cascade,
  imported_by  uuid not null references public.users(id) on delete cascade,
  file_name   text,
  member_count integer not null default 0,
  raw_data     jsonb,                            -- 导入的原始数据快照
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. 索引
-- ---------------------------------------------------------------------------
create index if not exists idx_teams_mentor on public.teams(mentor_id);
create index if not exists idx_team_members_team on public.team_members(team_id);
create index if not exists idx_team_members_user on public.team_members(user_id);
create index if not exists idx_assessments_user on public.assessments(user_id);
create index if not exists idx_imports_team on public.imports(team_id);

-- ---------------------------------------------------------------------------
-- 8. 行级安全（RLS）
-- ---------------------------------------------------------------------------
alter table public.users        enable row level security;
alter table public.teams        enable row level security;
alter table public.team_members enable row level security;
alter table public.profiles     enable row level security;
alter table public.assessments  enable row level security;
alter table public.imports      enable row level security;

-- 辅助函数：判断当前用户是否为指定团队的老师
create or replace function public.is_team_mentor(team_uuid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.teams t
    where t.id = team_uuid and t.mentor_id = auth.uid()
  );
$$;

-- 辅助函数：判断当前用户是否属于指定团队
create or replace function public.is_team_member(team_uuid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = team_uuid and tm.user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- 9. 各表 RLS 策略
-- ---------------------------------------------------------------------------

-- users：本人可读写自己；老师可读自己团队内的成员
drop policy if exists "users_select_self" on public.users;
create policy "users_select_self" on public.users
  for select using (id = auth.uid());

drop policy if exists "users_update_self" on public.users;
create policy "users_update_self" on public.users
  for update using (id = auth.uid());

drop policy if exists "users_select_team_members_for_mentor" on public.users;
create policy "users_select_team_members_for_mentor" on public.users
  for select using (
    exists (
      select 1 from public.teams t
      join public.team_members tm on tm.team_id = t.id
      where t.mentor_id = auth.uid() and tm.user_id = public.users.id
    )
  );

-- teams：老师可读写自己创建的团队；所有登录用户可读自己所在/创建的团队
drop policy if exists "teams_mentor_all" on public.teams;
create policy "teams_mentor_all" on public.teams
  for all using (mentor_id = auth.uid()) with check (mentor_id = auth.uid());

drop policy if exists "teams_member_select" on public.teams;
create policy "teams_member_select" on public.teams
  for select using (
    exists (select 1 from public.team_members tm where tm.team_id = id and tm.user_id = auth.uid())
  );

-- team_members：老师可管理自己团队的成员；成员可读自己团队的归属
drop policy if exists "team_members_mentor_all" on public.team_members;
create policy "team_members_mentor_all" on public.team_members
  for all using (public.is_team_mentor(team_id)) with check (public.is_team_mentor(team_id));

drop policy if exists "team_members_member_select" on public.team_members;
create policy "team_members_member_select" on public.team_members
  for select using (user_id = auth.uid() or public.is_team_member(team_id));

-- profiles：本人可读写自己；所属团队老师可读
drop policy if exists "profiles_self_all" on public.profiles;
create policy "profiles_self_all" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "profiles_mentor_select" on public.profiles;
create policy "profiles_mentor_select" on public.profiles
  for select using (
    exists (
      select 1 from public.team_members tm
      join public.teams t on t.id = tm.team_id
      where tm.user_id = public.profiles.id and t.mentor_id = auth.uid()
    )
  );

-- assessments：本人可读写；所属团队老师可读（老师查看成员测评数据）
drop policy if exists "assessments_self_all" on public.assessments;
create policy "assessments_self_all" on public.assessments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "assessments_mentor_select" on public.assessments;
create policy "assessments_mentor_select" on public.assessments
  for select using (
    exists (
      select 1 from public.team_members tm
      join public.teams t on t.id = tm.team_id
      where tm.user_id = public.assessments.user_id and t.mentor_id = auth.uid()
    )
  );

-- imports：老师可读写自己团队的导入记录
drop policy if exists "imports_mentor_all" on public.imports;
create policy "imports_mentor_all" on public.imports
  for all using (public.is_team_mentor(team_id)) with check (public.is_team_mentor(team_id));

-- ---------------------------------------------------------------------------
-- 10. 触发器：注册后自动创建 profiles 空记录（可选，也可由前端在完善资料时创建）
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 完成。下一步在 Supabase Dashboard → Authentication → Providers 中
-- 启用 Email（OTP 邮件验证码由 Supabase 自动发送，免费额度内）。
-- ============================================================================
