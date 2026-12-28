# 전설 혈맹 관리 웹 (thelegend-clan)

리니지 클래식 **전설** 혈맹을 위한 관리 웹사이트입니다.
기존 `linclan.life`와 완전히 다른 밝은 **화이트 + 블루** 화면, 40대 이상 혈원도 편하게 쓸 수 있게 큰 글씨·큰 버튼으로 만들었습니다.
**우원농장(Pig-world)과는 코드·데이터·서비스 모두 완전히 분리**되어 있습니다.

## 핵심 기능 (5개 메뉴)

| 메뉴 | 주소 | 내용 |
| --- | --- | --- |
| 홈 | `/` | 내 점수, 이번 주 내 분배금, 다음 정규 보스 카운트다운(03:00/09:00/15:00/21:00), 지원 중 아이템, 출석 바로가기 |
| 출석 | `/attendance` | 보스탐·공성전·오만·오만 대기조 세션 `[참석 확인]` (+1 / +2점), 관리자 세션 마감·수동 출석 인정 |
| 지원·룰렛 | `/items` | 1인 1회·5점 즉시 차감(환불 없음) 지원, 관리자 룰렛 추첨(시드·로그 영구 저장), 포기 처리 → 기존 지원자 재추첨 |
| 정산 | `/settlement` | 보스탐 아이템 판매금 N빵, 공제율(기본 0% + 아이템별), `MM/DD(요일)` 표기, 혈원 보기 / 관리자 보기 전환, 입금 확인·지급 완료 |
| 혈원 | `/members` | 클래스 필터·검색·레벨 분포, 스킬·장비·디스코드 연동, 내 닉네임 직접 변경 + 변경 이력 |

추가: `/login` — 자체 아이디·비밀번호 로그인, 회원가입(아이디·비밀번호·이메일·캐릭터 닉네임), 아이디 찾기·비밀번호 재설정 창.

> **현재 상태**: Supabase를 연결하기 전이라 모든 화면이 **데모 데이터 미리보기**로 동작합니다.
> 상단 배너 `데모 데이터 미리보기 · Supabase 연결 전`이 그 표시이며, 누른 내용은 브라우저 `localStorage`에 저장됩니다.
> 화면 오른쪽 위(모바일) / 왼쪽 사이드바(데스크톱)의 **혈원 / 관리자** 보기 모드를 바꿔 두 가지 화면을 모두 눌러 볼 수 있습니다.

## 기술 스택

- **Next.js 15 (App Router) + React 19 + TypeScript**
- **Tailwind CSS v4**
- **lucide-react** 아이콘
- **Supabase** (PostgreSQL · Auth · RLS) — 별도 프로젝트
- **Vercel** 무료 요금제 (`vercel.json` → 서울 리전 `icn1`)

## 시작하기 (로컬)

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # 타입 검사 + 프로덕션 빌드
```

`.env.example`을 복사해 `.env.local`을 만들고 값을 채웁니다. Supabase를 연결하기 전에는 비워 둬도 데모 데이터로 동작합니다.

## 1단계 — 별도 Supabase 프로젝트 만들기 (Pig-world와 분리!)

1. <https://supabase.com/dashboard> 에서 **New project** → 이름을 `thelegend-clan` 으로 정합니다.
   - **우원농장 `Pig-world`에서 쓰는 프로젝트는 절대 함께 쓰지 마세요.**
2. 프로젝트가 만들어지면 **SQL Editor** 를 열고 이 저장소의 `supabase/schema.sql` 전체를 붙여넣고 **Run** 합니다.
   - 테이블 12개, RLS 정책, `apply_item` / `draw_roulette` / `forfeit_item` / `confirm_settlement` / `mark_payout_paid` 함수, 기본 설정(`default_fee_rate = 0`)이 한 번에 설치됩니다.
   - 일반 혈원은 `settlements` · `settlement_payouts` 조회 시 **본인 분배금만** 보이고, 관리자(`admin` / `super_admin`)는 전체를 봅니다. (DB RLS로 강제)
3. **Project Settings → API** 에서 아래 값을 복사해 Vercel 환경변수에 넣습니다.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (서버 전용)
4. **Authentication → Sign In / Providers → Email** 을 켜고, 가입하면 `profiles` 행이 자동 생성됩니다.
   첫 가입 후 SQL Editor에서 본인을 총관리자로 지정하세요:
   ```sql
   update public.profiles set role = 'super_admin' where login_id = '본인아이디';
   ```
5. 이후 화면을 실제 DB에 연결할 때는 `user_metadata`에 `login_id` · `char_name`을 넣어 가입하고, 현재 데모용 `ClanProvider`를 Supabase 조회·RPC 호출로 바꾸면 됩니다.
   (지원 → `apply_item`, 룰렛 → `draw_roulette`, 포기 → `forfeit_item`, 정산 확정 → `confirm_settlement`, 지급 → `mark_payout_paid`)

## 2단계 — Discord 봇 환경변수

`[참석 확인]` 버튼을 눌렀을 때 디스코드 음성 채널에 실제로 들어가 있는지 확인하는 경량 봇에서 사용합니다.

- `DISCORD_BOT_TOKEN`
- `DISCORD_GUILD_ID`

세션 카드의 음성 채널 ID(`events.discord_channel_id`)와 혈원의 `profiles.discord_id`를 봇이 비교합니다.

## 3단계 — Vercel 배포 (Pig-world와 별도 프로젝트)

1. <https://vercel.com/new> → GitHub 저장소 **`pig-je/thelegend-clan`** 을 Import 합니다.
2. **프로젝트 이름은 `thelegend-clan` 으로 새로 만듭니다.** (Pig-world 프로젝트를 건드리지 않음)
3. Environment Variables에 `.env.example`의 값을 넣고 **Deploy** 합니다.
4. `vercel.json`의 `"regions": ["icn1"]` 로 서울 리전에 배포됩니다.

## 계산 규칙 메모

- 점수: 일반 보스탐 **+1**, 공성전 **+1**, 오만 **+1**, 오만 대기조 **+2** (세션당 1인 1회)
- 지원: 1인 1회, **5점 즉시 차감**, 미당첨·취소 시 환불 없음(소멸)
- 룰렛: 지원자 순서(접수 순) 고정, `당첨 순번 = 시드(8자리 16진수) % 지원자 수`, 모든 회차를 `roulette_logs`에 영구 저장
- 정산:
  - `공제액 = floor(판매가 × 공제율 / 100)`
  - `분배 대상액 = 판매가 - 공제액`
  - `1인당 배당금 = floor(분배 대상액 / 참석 인원)`
  - `자투리 = 분배 대상액 - (1인당 배당금 × 참석 인원)` → 혈맹비 귀속
  - 공제율은 전역 기본 `0%` + 아이템별 개별 지정, 정산 확정 시 당시 값으로 고정
  - 모든 날짜는 KST 기준 `MM/DD(요일)` (예: `12/28(월)`)

## 폴더 구조

```
thelegend-clan/
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx            # 루트 레이아웃 + ClanProvider
│  │  ├─ globals.css           # Tailwind v4 + 40대 이상 UX 기본 스타일
│  │  ├─ login/page.tsx        # 로그인 · 회원가입 · 계정 찾기
│  │  └─ (main)/               # 사이드바/하단탭이 붙는 5개 메뉴
│  │     ├─ page.tsx           # 홈
│  │     ├─ attendance/page.tsx
│  │     ├─ items/page.tsx
│  │     ├─ settlement/page.tsx
│  │     └─ members/page.tsx
│  ├─ components/
│  │  ├─ ClanProvider.tsx      # 데모 상태 + localStorage + 모든 동작
│  │  ├─ AppShell.tsx          # 모바일 하단 5탭 + 데스크톱 사이드바
│  │  ├─ RoleToggle.tsx        # 혈원 / 관리자 보기 전환
│  │  ├─ RouletteModal.tsx     # 룰렛 바퀴 + 시드 기록
│  │  └─ ui.tsx                # 카드 · 모달 · 배지 등 공통 UI
│  └─ lib/                     # 타입, 날짜(KST), 정산 계산, 룰렛 시드, 데모 데이터
├─ supabase/schema.sql         # 테이블 + RLS + RPC 함수
├─ .env.example
└─ vercel.json
```
