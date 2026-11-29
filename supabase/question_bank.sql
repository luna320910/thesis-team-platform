-- ============================================================================
-- 论文团队分工与测评平台 · 霍兰德(Holland)与 MBTI 测试题库建表 SQL
-- 目标数据库：Supabase (PostgreSQL 15+)
-- 语法说明：本脚本 100% 采用 PostgreSQL 原生语法，不含任何 ClickHouse 函数。
--   数组用 ARRAY[...] / '{...}'::text[]，JSON 用 jsonb，随机数用 md5/random()，
--   UUID 用 gen_random_uuid()，均可直接执行、幂等（可重复运行不报错）。
-- 执行方式：Supabase Dashboard → SQL Editor → 粘贴本脚本 → Run。
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. 扩展：UUID 生成（gen_random_uuid）
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. 前置依赖表（若主库 schema.sql 已建，则此处幂等跳过；若单独执行，则补齐）
-- ---------------------------------------------------------------------------

-- 1.1 users —— 用户（老师/学生），与 auth.users 一对一
create table if not exists public.users (
  id          uuid primary key references auth.users(id) on delete cascade,
  phone       text unique,
  name        text not null,
  role        text not null check (role in ('teacher', 'member')),
  joined      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 1.2 teams —— 团队
create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  join_code   text not null unique,
  mentor_id   uuid not null references public.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- 1.3 team_members —— 成员归属
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  user_id     uuid not null references public.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  unique (team_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 2. 题库定义表（只读元数据，不存用户作答）
-- ---------------------------------------------------------------------------

-- 2.1 霍兰德题目表（24 题，6 型 × 4 题，5 点李克特，全部正向计分）
create table if not exists public.question_holland (
  id           text primary key,                -- H1..H24
  qtype        text not null check (qtype in ('R','I','A','S','E','C')),
  qorder       smallint not null,               -- 展示顺序 1..24
  text         text not null,                   -- 题干
  scale_min    smallint not null default 1,     -- 量表下限（1=非常不符合）
  scale_max    smallint not null default 5,     -- 量表上限（5=非常符合）
  reverse      boolean not null default false,  -- 是否反向计分（霍兰德全部正向=false）
  created_at   timestamptz not null default now()
);

-- 2.2 MBTI 题目表（20 题，4 维 × 5 题，5 点李克特，高分偏向端已标注）
create table if not exists public.question_mbti (
  id           text primary key,                -- M1..M20
  dim          text not null check (dim in ('EI','SN','TF','JP')),
  pole         text not null check (pole in ('E','I','S','N','T','F','J','P')),
  qorder       smallint not null,               -- 展示顺序 1..20
  text         text not null,                   -- 题干
  scale_min    smallint not null default 1,
  scale_max    smallint not null default 5,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. 测评作答表（存用户作答与结果，沿用主库 assessments 的 layer 语义）
-- ---------------------------------------------------------------------------
create table if not exists public.assessments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  layer        text not null check (layer in ('ability','interest','collab')),
  data         jsonb not null default '{}'::jsonb,  -- 作答明细 / 结果
  done         boolean not null default false,
  updated_at   timestamptz not null default now(),
  unique (user_id, layer)
);

-- ---------------------------------------------------------------------------
-- 4. 索引
-- ---------------------------------------------------------------------------
create index if not exists idx_qh_type   on public.question_holland(qtype);
create index if not exists idx_qh_order  on public.question_holland(qorder);
create index if not exists idx_qm_dim    on public.question_mbti(dim);
create index if not exists idx_qm_order  on public.question_mbti(qorder);
create index if not exists idx_assess_user on public.assessments(user_id);

-- ---------------------------------------------------------------------------
-- 5. 行级安全（RLS）
--    · 题库表：所有登录用户（authenticated）可读，禁止增删改（后台统一维护）。
--    · assessments：本人可读写；所属团队老师可读（老师查看成员测评数据）。
-- ---------------------------------------------------------------------------
alter table public.question_holland enable row level security;
alter table public.question_mbti    enable row level security;
alter table public.users            enable row level security;
alter table public.teams            enable row level security;
alter table public.team_members     enable row level security;
alter table public.assessments      enable row level security;

-- 辅助函数：当前用户是否为指定团队的老师
create or replace function public.is_team_mentor(team_uuid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.teams t
    where t.id = team_uuid and t.mentor_id = auth.uid()
  );
$$;

-- 辅助函数：当前用户是否属于指定团队
create or replace function public.is_team_member(team_uuid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = team_uuid and tm.user_id = auth.uid()
  );
$$;

-- 题库表：登录用户只读
drop policy if exists "question_holland_select_auth" on public.question_holland;
create policy "question_holland_select_auth" on public.question_holland
  for select using (auth.role() = 'authenticated');

drop policy if exists "question_mbti_select_auth" on public.question_mbti;
create policy "question_mbti_select_auth" on public.question_mbti
  for select using (auth.role() = 'authenticated');

-- assessments：本人可读写
drop policy if exists "assessments_self_all" on public.assessments;
create policy "assessments_self_all" on public.assessments
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- assessments：所属团队老师可读
drop policy if exists "assessments_mentor_select" on public.assessments;
create policy "assessments_mentor_select" on public.assessments
  for select using (
    exists (
      select 1 from public.team_members tm
      join public.teams t on t.id = tm.team_id
      where tm.user_id = public.assessments.user_id and t.mentor_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 6. 题库数据（幂等插入：先清空再写入，保证可重复执行）
--    霍兰德 24 题 + MBTI 20 题，内容与前端 src/data/questions.ts 完全一致。
-- ---------------------------------------------------------------------------

-- 6.1 霍兰德（R现实型 / I研究型 / A艺术型 / S社会型 / E企业型 / C常规型）
truncate table public.question_holland;
insert into public.question_holland (id, qtype, qorder, text) values
  ('H1','R',1,'我愿意去养老院或社区做实地走访，亲手记录现场看到的情况。'),
  ('H2','R',2,'我喜欢动手整理调研素材、拍照录像、核对现场记录这类具体事务。'),
  ('H3','R',3,'比起坐在电脑前分析，我更愿意到真实场景里收集第一手资料。'),
  ('H4','R',4,'我愿意承担跑腿、联系场地、搬运和布置调研物资这类实际工作。'),
  ('H5','I',5,'我喜欢查阅大量文献，梳理前人研究并提出自己的分析。'),
  ('H6','I',6,'面对一个问题，我习惯先查资料、找数据、用逻辑把它论证清楚。'),
  ('H7','I',7,'我享受做数据统计、变量分析、写理论推导这类动脑的工作。'),
  ('H8','I',8,'我愿意反复推敲概念、证据和逻辑，直到论证站得住脚。'),
  ('H9','A',9,'我喜欢设计图表、排版画面，让研究结果看起来清楚又好看。'),
  ('H10','A',10,'我愿意打磨PPT、案例叙述和表达，让汇报更有感染力。'),
  ('H11','A',11,'我擅长用图文、比喻或故事把复杂内容讲得吸引人。'),
  ('H12','A',12,'我愿意为了视觉效果和表达效果反复调整细节。'),
  ('H13','S',13,'我愿意面对面访谈老人，耐心倾听他们讲述自己的经历。'),
  ('H14','S',14,'与人沟通时，我会主动照顾对方的感受和情绪。'),
  ('H15','S',15,'我愿意向受访者解释问卷、协助他们理解并填写。'),
  ('H16','S',16,'看到别人被理解和帮助，会让我很有成就感。'),
  ('H17','E',17,'我愿意牵头协调进度、推动大家按节点完成任务。'),
  ('H18','E',18,'我愿意对外联系老师、机构或其他团队，负责沟通对接。'),
  ('H19','E',19,'我愿意上台汇报、答辩，代表团队表达观点。'),
  ('H20','E',20,'我喜欢做决策、安排分工，并对结果负责。'),
  ('H21','C',21,'我愿意核对论文格式、逐条校对参考文献和注释。'),
  ('H22','C',22,'我擅长把资料、文件、数据分类整理得井井有条。'),
  ('H23','C',23,'面对重复性的细致工作，我有耐心做到准确无误。'),
  ('H24','C',24,'我愿意负责归档、检查清单、查漏补缺这类保障性工作。');

-- 6.2 MBTI（EI 5题 / SN 5题 / TF 5题 / JP 5题；pole 为高分偏向端）
truncate table public.question_mbti;
insert into public.question_mbti (id, dim, pole, qorder, text) values
  ('M1','EI','E',1,'组队做任务时，我更愿意和大家一起讨论着推进，而不是一个人闷头做。'),
  ('M2','EI','E',2,'完成一段高强度合作后，我更需要和人交流来恢复精力。'),
  ('M3','EI','E',3,'遇到问题时，我习惯先说出来和大家讨论，而不是先自己安静想清楚。'),
  ('M4','EI','E',4,'我更愿意在公开场合表达观点，而不是只在小组内部发言。'),
  ('M5','EI','E',5,'长时间独自工作会让我感到疲惫，我需要人际互动充电。'),
  ('M6','SN','S',6,'做论文时，我更关注具体事实、数据和细节是否准确。'),
  ('M7','SN','S',7,'我更愿意先把现有材料和事实弄扎实，再谈整体设想。'),
  ('M8','SN','S',8,'我喜欢研究可落地、可验证的内容，而不是抽象的新想法。'),
  ('M9','SN','S',9,'我习惯从一个个具体案例出发，而不是先构想宏大框架。'),
  ('M10','SN','S',10,'我更在意方案是否现实可行，而不是它是否新颖有创意。'),
  ('M11','TF','T',11,'分析材料时，我优先看逻辑是否严谨、证据是否客观。'),
  ('M12','TF','T',12,'做决定时，我更看重道理和对错，而不是大家的情绪感受。'),
  ('M13','TF','T',13,'即使会让别人不舒服，我也愿意指出逻辑上的问题。'),
  ('M14','TF','T',14,'我习惯用客观标准衡量成果，而不是照顾每个人的面子。'),
  ('M15','TF','T',15,'讨论分歧时，我更想把道理辩清楚，而不是维持气氛和谐。'),
  ('M16','JP','J',16,'我喜欢提前列好计划和节点，按计划一步步完成。'),
  ('M17','JP','J',17,'任务开始前，我会先定好目标和截止时间并严格执行。'),
  ('M18','JP','J',18,'我喜欢事情有确定安排，不喜欢临时频繁变动。'),
  ('M19','JP','J',19,'我倾向于先把任务完成，再留出时间放松。'),
  ('M20','JP','J',20,'我希望提前定稿、留足检查时间，而不是边做边改。');

-- ---------------------------------------------------------------------------
-- 7. 数据完整性校验（可选，执行后应返回 0 行，即无缺题/重复题）
-- ---------------------------------------------------------------------------
do $$
begin
  -- 霍兰德应恰好 24 题、6 型各 4 题
  if (select count(*) from public.question_holland) <> 24 then
    raise exception '霍兰德题库应恰好 24 题，当前 %', (select count(*) from public.question_holland);
  end if;
  if exists (
    select qtype from public.question_holland group by qtype having count(*) <> 4
  ) then
    raise exception '霍兰德六型应各 4 题';
  end if;
  -- MBTI 应恰好 20 题、4 维各 5 题
  if (select count(*) from public.question_mbti) <> 20 then
    raise exception 'MBTI 题库应恰好 20 题，当前 %', (select count(*) from public.question_mbti);
  end if;
  if exists (
    select dim from public.question_mbti group by dim having count(*) <> 5
  ) then
    raise exception 'MBTI 四维应各 5 题';
  end if;
end $$;

-- ============================================================================
-- 完成。
-- 验证查询（可选执行）：
--   select * from public.question_holland order by qorder;   -- 应 24 行
--   select * from public.question_mbti    order by qorder;   -- 应 20 行
--   select count(*) as h_cnt from public.question_holland;   -- 24
--   select count(*) as m_cnt from public.question_mbti;      -- 20
-- ============================================================================
