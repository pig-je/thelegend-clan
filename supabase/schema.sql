-- ═══════════════════════════════════════════════════════════════════════
-- 전설 혈맹 관리 웹 (thelegend-clan) — Supabase PostgreSQL 스키마 + RLS 정책
-- 새 Supabase 프로젝트(우원농장 Pig-world와 반드시 별도!)의 SQL Editor에서 한 번 실행하세요.
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- 1. 테이블
-- ─────────────────────────────────────────────────────────────

-- 혈원 프로필 (auth.users.id = profiles.id)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  login_id text not null unique check (login_id ~ '^[a-zA-Z0-9_.-]{3,30}$'),
  email text not null unique,
  char_name text not null unique check (char_length(char_name) between 2 and 12 and char_name !~ '\s'),
  role text not null default 'member' check (role in ('member', 'admin', 'super_admin')),
  class_name text not null default '기사' check (class_name in ('군주', '기사', '요정', '법사', '도적')),
  level integer not null default 1 check (level between 1 and 99),
  is_alt boolean not null default false,
  main_user_id uuid references public.profiles(id) on delete set null,
  discord_id text unique,
  discord_nick text,
  points integer not null default 0 check (points >= 0),
  skills_json jsonb not null default '[]'::jsonb,
  gear_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 닉네임 변경 이력 (모든 기록은 UUID로 이어지므로 닉네임만 바뀜)
create table if not exists public.nickname_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  old_name text not null,
  new_name text not null,
  changed_at timestamptz not null default now()
);

-- 전역 설정 (default_fee_rate = 0)
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

-- 세션 (보스탐 / 공성전 / 오만 / 오만 대기조)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('boss', 'siege', 'oman', 'oman_standby')),
  title text not null,
  points integer not null check (points > 0),
  discord_channel_id text,
  discord_channel_name text,
  status text not null default 'open' check (status in ('open', 'closed')),
  started_at timestamptz not null default now(),
  closed_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 출석 (세션당 1인 1회)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  points_awarded integer not null default 1 check (points_awarded > 0),
  is_manual boolean not null default false,
  manual_reason text,
  verified_by_discord boolean not null default false,
  verified_at timestamptz not null default now(),
  unique (event_id, user_id),
  check (not is_manual or (manual_reason is not null and char_length(trim(manual_reason)) >= 2))
);

-- 아이템 (경매 없음 — 점수 지원 + 룰렛)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  source_event_id uuid not null references public.events(id),
  name text not null,
  sale_price bigint not null check (sale_price >= 0),
  fee_rate numeric(5, 2) check (fee_rate is null or (fee_rate >= 0 and fee_rate <= 100)),
  acquired_at timestamptz not null,
  sold_at timestamptz,
  deposited_at timestamptz,
  status text not null default 'open' check (status in ('open', 'closed', 'drawn', 'forfeited', 'settled')),
  winner_id uuid references public.profiles(id),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 아이템 지원 (1인 1회, 5점 즉시 차감, 환불 없음)
create table if not exists public.item_applications (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  points_spent integer not null default 5 check (points_spent = 5),
  status text not null default 'applied' check (status in ('applied', 'won', 'lost', 'forfeited', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (item_id, user_id)
);

-- 룰렛 추첨 영구 기록
create table if not exists public.roulette_logs (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  round integer not null check (round >= 1),
  seed text not null check (seed ~ '^[0-9A-Fa-f]{8}$'),
  applicants_json jsonb not null,
  excluded_user_ids_json jsonb not null default '[]'::jsonb,
  winner_id uuid not null references public.profiles(id),
  drawn_by uuid not null references public.profiles(id),
  drawn_at timestamptz not null default now(),
  unique (item_id, round)
);

-- 정산 스냅샷 (아이템 1건당 1행, 확정 시 공제율·금액 고정)
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null unique references public.items(id),
  item_name text not null,
  source_event_id uuid not null references public.events(id),
  acquired_at timestamptz not null,
  sold_at timestamptz not null,
  sale_price bigint not null check (sale_price >= 0),
  fee_rate numeric(5, 2) not null check (fee_rate >= 0 and fee_rate <= 100),
  fee_amount bigint not null check (fee_amount >= 0),
  distributable bigint not null check (distributable >= 0),
  participant_count integer not null check (participant_count > 0),
  per_person bigint not null check (per_person >= 0),
  remainder bigint not null check (remainder >= 0),
  week_key text not null,
  settled_by uuid not null references public.profiles(id),
  settled_at timestamptz not null default now()
);

-- 정산 지급 내역 (참석자 1인 1행)
create table if not exists public.settlement_payouts (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  is_paid boolean not null default false,
  paid_at timestamptz,
  paid_by uuid references public.profiles(id),
  unique (settlement_id, user_id)
);

-- 점수 변동 기록
create table if not exists public.point_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta integer not null,
  balance_after integer not null,
  reason text not null,
  ref_type text,
  ref_id uuid,
  actor_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 비밀번호 재설정 1회용 토큰 (서버 service_role 전용)
create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- 인덱스
create index if not exists idx_nickname_history_user on public.nickname_history(user_id, changed_at desc);
create index if not exists idx_attendance_event on public.attendance(event_id);
create index if not exists idx_attendance_user on public.attendance(user_id);
create index if not exists idx_items_status on public.items(status);
create index if not exists idx_item_applications_item on public.item_applications(item_id);
create index if not exists idx_roulette_logs_item on public.roulette_logs(item_id, round);
create index if not exists idx_settlement_payouts_user on public.settlement_payouts(user_id);
create index if not exists idx_settlement_payouts_settlement on public.settlement_payouts(settlement_id);
create index if not exists idx_point_logs_user on public.point_logs(user_id, created_at desc);
create index if not exists idx_settlements_week on public.settlements(week_key);

-- 기본 설정값: 전역 공제율 0%
insert into public.settings (key, value)
values ('default_fee_rate', '0'::jsonb)
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────────────
-- 2. 권한 도우미 함수 및 트리거
-- ─────────────────────────────────────────────────────────────

-- 관리자(admin / super_admin) 여부
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin', 'super_admin')
  );
$$;

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch_updated_at on public.settings;
create trigger settings_touch_updated_at
  before update on public.settings
  for each row execute function public.touch_updated_at();

-- 일반 혈원이 role · points 등 보호 필드를 직접 바꾸지 못하게 함
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;
  if auth.uid() is null or auth.uid() <> old.id then
    raise exception '자신의 프로필만 수정할 수 있습니다';
  end if;
  new.id := old.id;
  new.login_id := old.login_id;
  new.email := old.email;
  new.role := old.role;
  new.points := old.points;
  new.is_alt := old.is_alt;
  new.main_user_id := old.main_user_id;
  new.discord_id := old.discord_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- 닉네임이 바뀌면 이력을 자동 기록 (UUID 기록은 그대로 유지)
create or replace function public.log_nickname_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.char_name is distinct from old.char_name then
    insert into public.nickname_history (user_id, old_name, new_name)
    values (old.id, old.char_name, new.char_name);
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_log_nickname on public.profiles;
create trigger profiles_log_nickname
  after update on public.profiles
  for each row execute function public.log_nickname_change();

-- auth.users 에 가입되면 profiles 행 자동 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, login_id, email, char_name, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'login_id', ''), 'user_' || substr(new.id::text, 1, 8)),
    coalesce(new.email, new.id::text || '@local.invalid'),
    coalesce(nullif(new.raw_user_meta_data ->> 'char_name', ''), '혈원' || substr(new.id::text, 1, 6)),
    'member'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 3. 핵심 RPC (RLS를 우회해야 하는 원자적 처리 — security definer)
-- ─────────────────────────────────────────────────────────────

-- 아이템 지원: 5점 즉시 차감, 1인 1회, 환불 없음
create or replace function public.apply_item(p_item_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_points integer;
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다';
  end if;

  select * into v_item from public.items where id = p_item_id for update;
  if not found then
    raise exception '아이템을 찾을 수 없습니다';
  end if;
  if v_item.status <> 'open' then
    raise exception '지원이 마감된 아이템입니다';
  end if;

  select points into v_points from public.profiles where id = v_uid for update;
  if v_points is null then
    raise exception '프로필을 찾을 수 없습니다';
  end if;

  if exists (
    select 1 from public.item_applications where item_id = p_item_id and user_id = v_uid
  ) then
    raise exception '1인 1회만 지원할 수 있습니다';
  end if;
  if v_points < 5 then
    raise exception '점수가 부족합니다 (5점 필요)';
  end if;

  update public.profiles set points = points - 5 where id = v_uid;
  insert into public.item_applications (item_id, user_id, points_spent, status)
  values (p_item_id, v_uid, 5, 'applied');
  insert into public.point_logs (user_id, delta, balance_after, reason, ref_type, ref_id, actor_id)
  values (v_uid, -5, v_points - 5, '아이템 지원: ' || v_item.name, 'item', p_item_id, v_uid);

  return v_points - 5;
end;
$$;

-- 룰렛 추첨: 관리자 전용, 시드로 결정적 당첨자 선정 + 영구 기록
-- 당첨자 = (시드 16진수 값) % 지원자 수 (지원자 순서 = 접수 순서)
create or replace function public.draw_roulette(p_item_id uuid, p_seed text)
returns public.roulette_logs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_excluded uuid[];
  v_count integer := 0;
  v_applicants jsonb := '[]'::jsonb;
  v_seed_value bigint;
  v_winner uuid;
  v_round integer;
  v_log public.roulette_logs;
begin
  if not public.is_admin() then
    raise exception '관리자만 룰렛을 돌릴 수 있습니다';
  end if;
  if p_seed !~ '^[0-9A-Fa-f]{8}$' then
    raise exception '시드는 8자리 16진수여야 합니다';
  end if;

  select * into v_item from public.items where id = p_item_id for update;
  if not found then
    raise exception '아이템을 찾을 수 없습니다';
  end if;
  if v_item.status not in ('closed', 'forfeited') then
    raise exception '마감되었거나 포기 처리된 아이템만 추첨할 수 있습니다';
  end if;

  select coalesce(array_agg(user_id), array[]::uuid[])
    into v_excluded
    from public.item_applications
    where item_id = p_item_id and status = 'forfeited';

  select count(*),
         coalesce(
           jsonb_agg(jsonb_build_object('user_id', a.user_id, 'char_name', p.char_name) order by a.created_at, a.id),
           '[]'::jsonb
         )
    into v_count, v_applicants
    from (
      select a.user_id, a.created_at, a.id
      from public.item_applications a
      where a.item_id = p_item_id and a.status in ('applied', 'lost')
      order by a.created_at, a.id
    ) a
    join public.profiles p on p.id = a.user_id;

  if v_count = 0 then
    raise exception '지원자가 없습니다';
  end if;

  v_seed_value := ('x' || p_seed)::bit(32)::bigint;

  select a.user_id
    into v_winner
    from (
      select a.user_id, a.created_at, a.id
      from public.item_applications a
      where a.item_id = p_item_id and a.status in ('applied', 'lost')
      order by a.created_at, a.id
      offset (v_seed_value % v_count)
      limit 1
    ) a;

  select coalesce(max(round), 0) + 1 into v_round
    from public.roulette_logs where item_id = p_item_id;

  insert into public.roulette_logs
    (item_id, round, seed, applicants_json, excluded_user_ids_json, winner_id, drawn_by)
  values
    (p_item_id, v_round, upper(p_seed), v_applicants, to_jsonb(v_excluded), v_winner, v_uid)
  returning * into v_log;

  update public.item_applications
     set status = case when user_id = v_winner then 'won' else 'lost' end
   where item_id = p_item_id and status in ('applied', 'lost');

  update public.items
     set status = 'drawn', winner_id = v_winner
   where id = p_item_id;

  return v_log;
end;
$$;

-- 당첨자 구매 포기 처리 → 기존 지원자 중 재추첨 대상만 남김
create or replace function public.forfeit_item(p_item_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.items%rowtype;
  v_remaining integer;
begin
  if not public.is_admin() then
    raise exception '관리자만 포기 처리할 수 있습니다';
  end if;

  select * into v_item from public.items where id = p_item_id for update;
  if not found then
    raise exception '아이템을 찾을 수 없습니다';
  end if;
  if v_item.status <> 'drawn' or v_item.winner_id is null then
    raise exception '포기 처리할 당첨자가 없습니다';
  end if;
  if v_item.sold_at is not null then
    raise exception '이미 판매가 끝난 아이템은 포기 처리할 수 없습니다';
  end if;

  update public.item_applications
     set status = 'forfeited'
   where item_id = p_item_id and user_id = v_item.winner_id and status = 'won';

  update public.items
     set status = 'forfeited', winner_id = null
   where id = p_item_id;

  select count(*) into v_remaining
    from public.item_applications
   where item_id = p_item_id and status in ('applied', 'lost');

  return v_remaining;
end;
$$;

-- 정산 확정: 공제율·금액 스냅샷 고정 + 참석자 전원에게 N빵 배정
create or replace function public.confirm_settlement(p_item_id uuid)
returns public.settlements
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item public.items%rowtype;
  v_default numeric(5, 2) := 0;
  v_fee_rate numeric(5, 2);
  v_fee_amount bigint;
  v_distributable bigint;
  v_count integer := 0;
  v_per bigint;
  v_remainder bigint;
  v_settlement public.settlements;
begin
  if not public.is_admin() then
    raise exception '관리자만 정산을 확정할 수 있습니다';
  end if;

  select * into v_item from public.items where id = p_item_id for update;
  if not found then
    raise exception '아이템을 찾을 수 없습니다';
  end if;
  if v_item.status = 'settled' then
    raise exception '이미 정산을 확정한 아이템입니다';
  end if;
  if v_item.sold_at is null then
    raise exception '판매가 끝난 아이템만 정산할 수 있습니다';
  end if;
  if v_item.deposited_at is null then
    raise exception '당첨자 입금 확인이 먼저 필요합니다';
  end if;

  select count(distinct user_id) into v_count
    from public.attendance where event_id = v_item.source_event_id;
  if v_count = 0 then
    raise exception '출석한 참석자가 없어 정산할 수 없습니다';
  end if;

  select coalesce(
           (select (value #>> '{}')::numeric from public.settings where key = 'default_fee_rate'),
           0
         )
    into v_default;

  v_fee_rate := coalesce(v_item.fee_rate, v_default, 0);
  v_fee_amount := floor(v_item.sale_price * v_fee_rate / 100.0)::bigint;
  v_distributable := v_item.sale_price - v_fee_amount;
  v_per := floor(v_distributable::numeric / v_count)::bigint;
  v_remainder := v_distributable - v_per * v_count;

  insert into public.settlements (
    item_id, item_name, source_event_id, acquired_at, sold_at, sale_price,
    fee_rate, fee_amount, distributable, participant_count, per_person, remainder,
    week_key, settled_by
  )
  values (
    p_item_id, v_item.name, v_item.source_event_id, v_item.acquired_at, v_item.sold_at, v_item.sale_price,
    v_fee_rate, v_fee_amount, v_distributable, v_count, v_per, v_remainder,
    to_char(
      (v_item.sold_at at time zone 'Asia/Seoul')::date
        - ((extract(dow from (v_item.sold_at at time zone 'Asia/Seoul'))::int + 6) % 7),
      'YYYY-MM-DD'
    ),
    v_uid
  )
  returning * into v_settlement;

  insert into public.settlement_payouts (settlement_id, item_id, user_id, amount)
  select v_settlement.id, p_item_id, a.user_id, v_per
    from (select distinct user_id from public.attendance where event_id = v_item.source_event_id) a;

  update public.items
     set status = 'settled', fee_rate = v_fee_rate
   where id = p_item_id;

  return v_settlement;
end;
$$;

-- 지급 완료 처리 (관리자 전용)
create or replace function public.mark_payout_paid(p_payout_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '관리자만 지급 완료 처리할 수 있습니다';
  end if;
  update public.settlement_payouts
     set is_paid = true, paid_at = now(), paid_by = auth.uid()
   where id = p_payout_id and is_paid = false;
end;
$$;

-- 함수 권한
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.apply_item(uuid) from public;
grant execute on function public.apply_item(uuid) to authenticated;
revoke all on function public.draw_roulette(uuid, text) from public;
grant execute on function public.draw_roulette(uuid, text) to authenticated;
revoke all on function public.forfeit_item(uuid) from public;
grant execute on function public.forfeit_item(uuid) to authenticated;
revoke all on function public.confirm_settlement(uuid) from public;
grant execute on function public.confirm_settlement(uuid) to authenticated;
revoke all on function public.mark_payout_paid(uuid) from public;
grant execute on function public.mark_payout_paid(uuid) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 4. RLS (행 수준 보안) — 모든 테이블 활성화
-- ─────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.nickname_history enable row level security;
alter table public.settings enable row level security;
alter table public.events enable row level security;
alter table public.attendance enable row level security;
alter table public.items enable row level security;
alter table public.item_applications enable row level security;
alter table public.roulette_logs enable row level security;
alter table public.settlements enable row level security;
alter table public.settlement_payouts enable row level security;
alter table public.point_logs enable row level security;
alter table public.password_reset_tokens enable row level security;

-- profiles: 로그인한 혈원은 디렉터리 조회 가능, 수정은 본인 또는 관리자
create policy "profiles_select_authenticated"
  on public.profiles for select to authenticated using (true);

create policy "profiles_insert_self"
  on public.profiles for insert to authenticated with check (id = auth.uid());

create policy "profiles_update_self_or_admin"
  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- nickname_history: 본인 것만(관리자는 전체)
create policy "nickname_history_select_own_or_admin"
  on public.nickname_history for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "nickname_history_insert_own"
  on public.nickname_history for insert to authenticated
  with check (user_id = auth.uid());

-- settings: 조회는 전체, 변경은 관리자만
create policy "settings_select_authenticated"
  on public.settings for select to authenticated using (true);

create policy "settings_insert_admin"
  on public.settings for insert to authenticated with check (public.is_admin());

create policy "settings_update_admin"
  on public.settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- events: 조회는 전체, 열기/마감 등 변경은 관리자만
create policy "events_select_authenticated"
  on public.events for select to authenticated using (true);

create policy "events_insert_admin"
  on public.events for insert to authenticated with check (public.is_admin());

create policy "events_update_admin"
  on public.events for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "events_delete_admin"
  on public.events for delete to authenticated using (public.is_admin());

-- attendance: 조회는 전체, 본인 자동 출석(디스코드 검증)은 본인만, 수동 인정은 관리자만
create policy "attendance_select_authenticated"
  on public.attendance for select to authenticated using (true);

create policy "attendance_insert_self_discord"
  on public.attendance for insert to authenticated
  with check (user_id = auth.uid() and is_manual = false and verified_by_discord = true);

create policy "attendance_insert_admin"
  on public.attendance for insert to authenticated with check (public.is_admin());

create policy "attendance_update_admin"
  on public.attendance for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "attendance_delete_admin"
  on public.attendance for delete to authenticated using (public.is_admin());

-- items: 조회는 전체, 등록·수정은 관리자만 (지원 차감은 apply_item RPC)
create policy "items_select_authenticated"
  on public.items for select to authenticated using (true);

create policy "items_insert_admin"
  on public.items for insert to authenticated with check (public.is_admin());

create policy "items_update_admin"
  on public.items for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "items_delete_admin"
  on public.items for delete to authenticated using (public.is_admin());

-- item_applications: 본인 것만(관리자는 전체). 신규 지원은 apply_item RPC 로만 가능(직접 INSERT 정책 없음)
create policy "item_applications_select_own_or_admin"
  on public.item_applications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "item_applications_update_admin"
  on public.item_applications for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- roulette_logs: 공정성 확인을 위해 전체 조회 가능, 기록은 관리자/추첨 RPC 만
create policy "roulette_logs_select_authenticated"
  on public.roulette_logs for select to authenticated using (true);

create policy "roulette_logs_insert_admin"
  on public.roulette_logs for insert to authenticated with check (public.is_admin());

-- ★ settlements / settlement_payouts: 일반 혈원은 "본인 분배금"만 SELECT 가능, 관리자는 전체
create policy "settlement_payouts_select_own_or_admin"
  on public.settlement_payouts for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "settlement_payouts_insert_admin"
  on public.settlement_payouts for insert to authenticated with check (public.is_admin());

create policy "settlement_payouts_update_admin"
  on public.settlement_payouts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "settlements_select_own_payout_or_admin"
  on public.settlements for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.settlement_payouts p
      where p.settlement_id = settlements.id and p.user_id = auth.uid()
    )
  );

create policy "settlements_insert_admin"
  on public.settlements for insert to authenticated with check (public.is_admin());

create policy "settlements_update_admin"
  on public.settlements for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- point_logs: 본인 것만(관리자는 전체), 기록은 서버/RPC 만
create policy "point_logs_select_own_or_admin"
  on public.point_logs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- password_reset_tokens: 정책 없음 = authenticated 직접 접근 불가 (service_role 서버 전용)

-- ─────────────────────────────────────────────────────────────
-- 5. 테이블 권한
-- ─────────────────────────────────────────────────────────────
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.nickname_history to authenticated;
grant select, insert, update, delete on public.settings to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.item_applications to authenticated;
grant select, insert, update, delete on public.roulette_logs to authenticated;
grant select, insert, update, delete on public.settlements to authenticated;
grant select, insert, update, delete on public.settlement_payouts to authenticated;
grant select, insert, update, delete on public.point_logs to authenticated;
grant all on public.password_reset_tokens to service_role;

-- ═══════════════════════════════════════════════════════════════════════
-- 설치 후 확인:
--   1) Authentication → Users 에서 첫 가입 후 profiles 행 생성 확인
--   2) SQL Editor 에서:
--      update public.profiles set role = 'super_admin' where login_id = '본인아이디';
--   3) 일반 혈원이 settlement_payouts / settlements 에서 본인 것만 보이는지 확인
-- ═══════════════════════════════════════════════════════════════════════
