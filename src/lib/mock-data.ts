import { getWeekKey, kstDateAt } from "./date";
import { calculateSettlement } from "./settlement";
import type {
  Attendance,
  ClanEvent,
  ClanItem,
  ClanState,
  ItemApplication,
  Member,
  NicknameHistory,
  PointLog,
  RouletteLog,
  Settlement,
  SettlementPayout,
} from "./types";

export const CURRENT_USER_ID = "00000000-0000-4000-8000-000000000001";

/** 저장된 데모 데이터 형식이 바뀌면 올려서 예전 localStorage를 새 데이터로 교체 */
export const DEMO_VERSION = 1;

const uid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const MINUTE = 60 * 1000;

/** 기준 시각에서 분 단위로 더한 ISO 문자열 */
const addMinutes = (iso: string, minutes: number): string =>
  new Date(new Date(iso).getTime() + minutes * MINUTE).toISOString();

export function buildInitialState(): ClanState {
  // ── 혈원 ──────────────────────────────────────────────
  const members: Member[] = [
    {
      id: uid(1),
      login_id: "wolyeong",
      email: "wolyeong@example.com",
      char_name: "월영검객",
      role: "member",
      class_name: "기사",
      level: 58,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u1",
      discord_nick: "월영검객",
      points: 23,
      skills: ["검기 폭발", "인내"],
      gear: ["+7 다마스커스", "+5 플레이트 아머"],
      created_at: kstDateAt(-40, 10, 0),
    },
    {
      id: uid(2),
      login_id: "jinbukking",
      email: "jinbukking@example.com",
      char_name: "진북의왕",
      role: "super_admin",
      class_name: "군주",
      level: 72,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u2",
      discord_nick: "진북의왕",
      points: 40,
      skills: ["군주 오라", "아머 브레이크"],
      gear: ["+9 대검", "+8 플레이트 아머"],
      created_at: kstDateAt(-40, 10, 5),
    },
    {
      id: uid(3),
      login_id: "masanfire",
      email: "masanfire@example.com",
      char_name: "마산불꽃",
      role: "admin",
      class_name: "법사",
      level: 65,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u3",
      discord_nick: "마산불꽃",
      points: 18,
      skills: ["파이어 스톰", "매직 실드"],
      gear: ["+6 스태프", "+4 로브"],
      created_at: kstDateAt(-39, 11, 0),
    },
    {
      id: uid(4),
      login_id: "hapfofairy",
      email: "hapfofairy@example.com",
      char_name: "합포요정",
      role: "member",
      class_name: "요정",
      level: 61,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u4",
      discord_nick: "합포요정",
      points: 12,
      skills: ["트리플 애로우"],
      gear: ["+7 활"],
      created_at: kstDateAt(-35, 12, 0),
    },
    {
      id: uid(5),
      login_id: "changwonrogue",
      email: "changwonrogue@example.com",
      char_name: "창원도적",
      role: "member",
      class_name: "도적",
      level: 59,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u5",
      discord_nick: "창원도적",
      points: 8,
      skills: ["암살"],
      gear: ["+6 단검"],
      created_at: kstDateAt(-34, 12, 0),
    },
    {
      id: uid(6),
      login_id: "ainhasad",
      email: "ainhasad@example.com",
      char_name: "아인하사드",
      role: "admin",
      class_name: "기사",
      level: 68,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u6",
      discord_nick: "아인하사드",
      points: 31,
      skills: ["소드 마스터리", "인내"],
      gear: ["+8 클레이모어", "+7 실드"],
      created_at: kstDateAt(-34, 12, 5),
    },
    {
      id: uid(7),
      login_id: "legendknight",
      email: "legendknight@example.com",
      char_name: "전설기사",
      role: "member",
      class_name: "기사",
      level: 55,
      is_alt: false,
      main_user_id: null,
      discord_id: null,
      discord_nick: null,
      points: 3,
      skills: ["인내"],
      gear: ["+5 롱소드"],
      created_at: kstDateAt(-30, 13, 0),
    },
    {
      id: uid(8),
      login_id: "wolyeongmage",
      email: "wolyeongmage@example.com",
      char_name: "월영법사",
      role: "member",
      class_name: "법사",
      level: 63,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u8",
      discord_nick: "월영법사",
      points: 15,
      skills: ["라이트닝", "매직 실드"],
      gear: ["+6 스태프"],
      created_at: kstDateAt(-30, 13, 5),
    },
    {
      id: uid(9),
      login_id: "jinhaeelf",
      email: "jinhaeelf@example.com",
      char_name: "진해요정",
      role: "member",
      class_name: "요정",
      level: 57,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u9",
      discord_nick: "진해요정",
      points: 9,
      skills: ["트리플 애로우"],
      gear: ["+6 활"],
      created_at: kstDateAt(-28, 14, 0),
    },
    {
      id: uid(10),
      login_id: "goseongknight",
      email: "goseongknight@example.com",
      char_name: "고성기사",
      role: "member",
      class_name: "기사",
      level: 52,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u10",
      discord_nick: "고성기사",
      points: 5,
      skills: ["인내"],
      gear: ["+5 플레이트 아머"],
      created_at: kstDateAt(-25, 14, 0),
    },
    {
      id: uid(11),
      login_id: "masanking",
      email: "masanking@example.com",
      char_name: "마산군주",
      role: "member",
      class_name: "군주",
      level: 70,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u11",
      discord_nick: "마산군주",
      points: 21,
      skills: ["군주 오라"],
      gear: ["+8 대검", "+7 플레이트 아머"],
      created_at: kstDateAt(-25, 14, 5),
    },
    {
      id: uid(12),
      login_id: "bormrogue",
      email: "bormrogue@example.com",
      char_name: "보름도적",
      role: "member",
      class_name: "도적",
      level: 64,
      is_alt: false,
      main_user_id: null,
      discord_id: "disc-u12",
      discord_nick: "보름도적",
      points: 11,
      skills: ["암살", "독 칼날"],
      gear: ["+7 단검"],
      created_at: kstDateAt(-22, 15, 0),
    },
    {
      id: uid(13),
      login_id: "wolyeongalt",
      email: "wolyeongalt@example.com",
      char_name: "월영검객부캐",
      role: "member",
      class_name: "법사",
      level: 45,
      is_alt: true,
      main_user_id: uid(1),
      discord_id: null,
      discord_nick: null,
      points: 0,
      skills: ["파이어볼"],
      gear: ["+3 스태프"],
      created_at: kstDateAt(-20, 15, 0),
    },
  ];

  // ── 일정 (오늘 = 0, 어제 = -1, 그제 = -2) ──────────────
  const events: ClanEvent[] = [
    {
      id: "ev-boss-today",
      type: "boss",
      title: "월요일 보스탐",
      points: 1,
      discord_channel_id: "disc-boss-1",
      discord_channel_name: "보스탐-1",
      status: "open",
      started_at: kstDateAt(0, 21, 0),
      closed_at: null,
      created_by: uid(2),
    },
    {
      id: "ev-oman-today",
      type: "oman",
      title: "오만의 탑",
      points: 1,
      discord_channel_id: "disc-oman-1",
      discord_channel_name: "오만-1",
      status: "open",
      started_at: kstDateAt(0, 22, 0),
      closed_at: null,
      created_by: uid(2),
    },
    {
      id: "ev-standby-today",
      type: "oman_standby",
      title: "오만 대기조",
      points: 2,
      discord_channel_id: "disc-oman-standby",
      discord_channel_name: "오만-대기",
      status: "open",
      started_at: kstDateAt(0, 22, 0),
      closed_at: null,
      created_by: uid(2),
    },
    {
      id: "ev-siege-yesterday",
      type: "siege",
      title: "공성전",
      points: 1,
      discord_channel_id: "disc-siege-1",
      discord_channel_name: "공성전-1",
      status: "closed",
      started_at: kstDateAt(-1, 20, 0),
      closed_at: kstDateAt(-1, 23, 0),
      created_by: uid(2),
    },
    {
      id: "ev-boss-sat",
      type: "boss",
      title: "토요일 보스탐",
      points: 1,
      discord_channel_id: "disc-boss-1",
      discord_channel_name: "보스탐-1",
      status: "closed",
      started_at: kstDateAt(-2, 21, 0),
      closed_at: kstDateAt(-2, 23, 30),
      created_by: uid(6),
    },
    {
      id: "ev-boss-sun",
      type: "boss",
      title: "일요일 보스탐",
      points: 1,
      discord_channel_id: "disc-boss-1",
      discord_channel_name: "보스탐-1",
      status: "closed",
      started_at: kstDateAt(-1, 21, 0),
      closed_at: kstDateAt(-1, 23, 30),
      created_by: uid(6),
    },
  ];

  const eventById = new Map(events.map((e) => [e.id, e]));
  const attendance: Attendance[] = [];
  let attendanceSeq = 0;
  const addAttendance = (
    eventId: string,
    userId: string,
    manual = false,
    reason: string | null = null
  ): void => {
    const ev = eventById.get(eventId);
    if (!ev) return;
    attendanceSeq += 1;
    const base = ev.started_at;
    attendance.push({
      id: `att-${String(attendanceSeq).padStart(3, "0")}`,
      event_id: eventId,
      user_id: userId,
      points_awarded: ev.points,
      is_manual: manual,
      manual_reason: manual ? reason : null,
      verified_by_discord: !manual,
      verified_at: addMinutes(base, attendanceSeq * 2),
    });
  };

  [1, 2, 3, 6, 8].forEach((n) => addAttendance("ev-boss-sat", uid(n)));
  // 수동 인정 예시 1건
  addAttendance("ev-boss-sat", uid(9), true, "디스코드 봇 점검 중이어서 관리자가 수동 인정");
  [1, 2, 3, 6, 8, 11].forEach((n) => addAttendance("ev-siege-yesterday", uid(n)));
  [1, 2, 4, 5, 6, 8, 11].forEach((n) => addAttendance("ev-boss-sun", uid(n)));
  // 진행 중 세션 미리 참석한 혈원
  [2, 3].forEach((n) => addAttendance("ev-boss-today", uid(n)));
  [2].forEach((n) => addAttendance("ev-oman-today", uid(n)));

  // ── 아이템 ────────────────────────────────────────────
  const items: ClanItem[] = [
    {
      id: "it-1",
      source_event_id: "ev-boss-sat",
      name: "축복받은 미스릴 갑옷",
      sale_price: 12_000_000,
      fee_rate: null,
      acquired_at: kstDateAt(-2, 22, 10),
      sold_at: null,
      deposited_at: null,
      status: "open",
      winner_id: null,
      created_at: kstDateAt(-2, 22, 20),
    },
    {
      id: "it-2",
      source_event_id: "ev-siege-yesterday",
      name: "고대의 검",
      sale_price: 8_500_000,
      fee_rate: null,
      acquired_at: kstDateAt(-1, 21, 30),
      sold_at: null,
      deposited_at: null,
      status: "open",
      winner_id: null,
      created_at: kstDateAt(-1, 21, 40),
    },
    {
      id: "it-3",
      source_event_id: "ev-siege-yesterday",
      name: "축복받은 정령의 반지",
      sale_price: 5_000_000,
      fee_rate: null,
      acquired_at: kstDateAt(-1, 21, 45),
      sold_at: null,
      deposited_at: null,
      status: "open",
      winner_id: null,
      created_at: kstDateAt(-1, 21, 50),
    },
    {
      id: "it-4",
      source_event_id: "ev-boss-sun",
      name: "저주받은 대검",
      sale_price: 6_000_000,
      fee_rate: null,
      acquired_at: kstDateAt(-1, 22, 0),
      sold_at: null,
      deposited_at: null,
      status: "closed",
      winner_id: null,
      created_at: kstDateAt(-1, 22, 15),
    },
    {
      id: "it-5",
      source_event_id: "ev-boss-sat",
      name: "미스릴 판금 갑옷",
      sale_price: 4_200_000,
      fee_rate: null,
      acquired_at: kstDateAt(-2, 22, 20),
      sold_at: null,
      deposited_at: null,
      status: "closed",
      winner_id: null,
      created_at: kstDateAt(-2, 22, 30),
    },
    {
      id: "it-6",
      source_event_id: "ev-boss-sat",
      name: "축복받은 투구",
      sale_price: 3_500_000,
      fee_rate: null,
      acquired_at: kstDateAt(-2, 22, 30),
      sold_at: null,
      deposited_at: null,
      status: "drawn",
      winner_id: uid(3),
      created_at: kstDateAt(-2, 22, 40),
    },
    {
      id: "it-7",
      source_event_id: "ev-boss-sat",
      name: "오만의 보석",
      sale_price: 10_000_000,
      fee_rate: null,
      acquired_at: kstDateAt(-2, 22, 40),
      sold_at: kstDateAt(0, 10, 0),
      deposited_at: kstDateAt(0, 10, 10),
      status: "settled",
      winner_id: uid(8),
      created_at: kstDateAt(-2, 22, 50),
    },
    {
      id: "it-8",
      source_event_id: "ev-boss-sat",
      name: "용의 비늘",
      sale_price: 7_500_000,
      fee_rate: 5,
      acquired_at: kstDateAt(-2, 23, 0),
      sold_at: kstDateAt(0, 10, 30),
      deposited_at: kstDateAt(0, 10, 40),
      status: "settled",
      winner_id: uid(2),
      created_at: kstDateAt(-2, 23, 5),
    },
    {
      id: "it-9",
      source_event_id: "ev-boss-sun",
      name: "빛나는 투구",
      sale_price: 9_000_000,
      fee_rate: null,
      acquired_at: kstDateAt(-1, 22, 10),
      sold_at: kstDateAt(0, 10, 45),
      deposited_at: null,
      status: "drawn",
      winner_id: uid(4),
      created_at: kstDateAt(-1, 22, 20),
    },
  ];

  const itemById = new Map(items.map((i) => [i.id, i]));
  const applications: ItemApplication[] = [];
  let appSeq = 0;
  const addApp = (itemId: string, userId: string, status: ItemApplication["status"], createdAt?: string): void => {
    appSeq += 1;
    const item = itemById.get(itemId);
    applications.push({
      id: `app-${String(appSeq).padStart(3, "0")}`,
      item_id: itemId,
      user_id: userId,
      points_spent: 5,
      status,
      created_at: createdAt ?? addMinutes(item?.created_at ?? new Date().toISOString(), appSeq * 3),
    });
  };

  // it-1: 지원 3명 (내가 지원 가능)
  addApp("it-1", uid(2), "applied", addMinutes(itemById.get("it-1")!.created_at, 5));
  addApp("it-1", uid(4), "applied", addMinutes(itemById.get("it-1")!.created_at, 12));
  addApp("it-1", uid(8), "applied", addMinutes(itemById.get("it-1")!.created_at, 20));
  // it-2: 지원 1명
  addApp("it-2", uid(5), "applied", addMinutes(itemById.get("it-2")!.created_at, 8));
  // it-3: 지원 없음
  // it-4: 마감 · 6명
  addApp("it-4", uid(2), "applied", addMinutes(itemById.get("it-4")!.created_at, 4));
  addApp("it-4", uid(3), "applied", addMinutes(itemById.get("it-4")!.created_at, 9));
  addApp("it-4", uid(4), "applied", addMinutes(itemById.get("it-4")!.created_at, 14));
  addApp("it-4", uid(6), "applied", addMinutes(itemById.get("it-4")!.created_at, 21));
  addApp("it-4", uid(8), "applied", addMinutes(itemById.get("it-4")!.created_at, 26));
  addApp("it-4", uid(9), "applied", addMinutes(itemById.get("it-4")!.created_at, 33));
  // it-5: 마감 · 2명
  addApp("it-5", uid(5), "applied", addMinutes(itemById.get("it-5")!.created_at, 6));
  addApp("it-5", uid(10), "applied", addMinutes(itemById.get("it-5")!.created_at, 15));
  // it-6: 당첨 완료 (마산불꽃 당첨)
  addApp("it-6", uid(3), "won", addMinutes(itemById.get("it-6")!.created_at, 3));
  addApp("it-6", uid(4), "lost", addMinutes(itemById.get("it-6")!.created_at, 8));
  addApp("it-6", uid(7), "lost", addMinutes(itemById.get("it-6")!.created_at, 15));
  // it-7: 정산 완료 (월영법사 당첨)
  addApp("it-7", uid(8), "won", addMinutes(itemById.get("it-7")!.created_at, 4));
  addApp("it-7", uid(2), "lost", addMinutes(itemById.get("it-7")!.created_at, 9));
  addApp("it-7", uid(4), "lost", addMinutes(itemById.get("it-7")!.created_at, 14));
  // it-8: 정산 완료 (진북의왕 당첨)
  addApp("it-8", uid(2), "won", addMinutes(itemById.get("it-8")!.created_at, 2));
  addApp("it-8", uid(5), "lost", addMinutes(itemById.get("it-8")!.created_at, 7));
  // it-9: 판매 완료 · 정산 대기 (합포요정 당첨)
  addApp("it-9", uid(4), "won", addMinutes(itemById.get("it-9")!.created_at, 5));
  addApp("it-9", uid(2), "lost", addMinutes(itemById.get("it-9")!.created_at, 10));
  addApp("it-9", uid(8), "lost", addMinutes(itemById.get("it-9")!.created_at, 15));

  const nameOf = (id: string): string => members.find((m) => m.id === id)?.char_name ?? "알 수 없음";
  const applicantList = (itemId: string, winnerId: string): { user_id: string; char_name: string }[] => {
    const won = applications.find((a) => a.item_id === itemId && a.user_id === winnerId);
    const others = applications.filter((a) => a.item_id === itemId && a.user_id !== winnerId);
    return [won, ...others]
      .filter((a): a is ItemApplication => Boolean(a))
      .map((a) => ({ user_id: a.user_id, char_name: nameOf(a.user_id) }));
  };

  // ── 룰렛 기록 (시드 = 16진수 % 지원자 수 → 당첨자 인덱스 0) ──
  const rouletteLogs: RouletteLog[] = [
    {
      id: "rl-1",
      item_id: "it-6",
      round: 1,
      seed: "5F3759DF",
      applicants_json: applicantList("it-6", uid(3)),
      excluded_user_ids_json: [],
      winner_id: uid(3),
      drawn_by: uid(2),
      drawn_at: addMinutes(itemById.get("it-6")!.created_at, 40),
    },
    {
      id: "rl-2",
      item_id: "it-7",
      round: 1,
      seed: "5F3759DF",
      applicants_json: applicantList("it-7", uid(8)),
      excluded_user_ids_json: [],
      winner_id: uid(8),
      drawn_by: uid(2),
      drawn_at: addMinutes(itemById.get("it-7")!.created_at, 30),
    },
    {
      id: "rl-3",
      item_id: "it-8",
      round: 1,
      seed: "FD6ED390",
      applicants_json: applicantList("it-8", uid(2)),
      excluded_user_ids_json: [],
      winner_id: uid(2),
      drawn_by: uid(2),
      drawn_at: addMinutes(itemById.get("it-8")!.created_at, 25),
    },
    {
      id: "rl-4",
      item_id: "it-9",
      round: 1,
      seed: "5F3759DF",
      applicants_json: applicantList("it-9", uid(4)),
      excluded_user_ids_json: [],
      winner_id: uid(4),
      drawn_by: uid(2),
      drawn_at: addMinutes(itemById.get("it-9")!.created_at, 30),
    },
  ];

  // ── 정산 (이번 주: 오늘 판매분 2건 확정) ─────────────────
  const weekKey = getWeekKey(Date.now());
  const settlements: Settlement[] = [];
  const payouts: SettlementPayout[] = [];
  let payoutSeq = 0;

  const settle = (
    itemId: string,
    feeRate: number,
    settledAt: string,
    paidUserIds: string[]
  ): void => {
    const item = itemById.get(itemId);
    if (!item || !item.sold_at || !item.winner_id) return;
    const participantIds = attendance
      .filter((a) => a.event_id === item.source_event_id)
      .map((a) => a.user_id);
    const calc = calculateSettlement(item.sale_price, feeRate, participantIds.length);
    const settlementId = `st-${settlements.length + 1}`;
    settlements.push({
      id: settlementId,
      item_id: item.id,
      item_name: item.name,
      source_event_id: item.source_event_id,
      acquired_at: item.acquired_at,
      sold_at: item.sold_at,
      sale_price: calc.salePrice,
      fee_rate: calc.feeRate,
      fee_amount: calc.feeAmount,
      distributable: calc.distributable,
      participant_count: calc.participantCount,
      per_person: calc.perPerson,
      remainder: calc.remainder,
      week_key: getWeekKey(item.sold_at),
      settled_by: uid(2),
      settled_at: settledAt,
    });
    participantIds.forEach((userId) => {
      payoutSeq += 1;
      const isPaid = paidUserIds.includes(userId);
      payouts.push({
        id: `po-${String(payoutSeq).padStart(3, "0")}`,
        settlement_id: settlementId,
        item_id: item.id,
        user_id: userId,
        amount: calc.perPerson,
        is_paid: isPaid,
        paid_at: isPaid ? settledAt : null,
        paid_by: isPaid ? uid(2) : null,
      });
    });
  };

  settle("it-7", 0, kstDateAt(0, 11, 0), [uid(2), uid(3), uid(6), uid(8)]);
  settle("it-8", 5, kstDateAt(0, 11, 5), [uid(1), uid(2), uid(3), uid(6), uid(8)]);

  // ── 닉네임 변경 이력 ──────────────────────────────────
  const nicknameHistory: NicknameHistory[] = [
    {
      id: "nh-1",
      user_id: uid(1),
      old_name: "월영기사",
      new_name: "월영검객",
      changed_at: kstDateAt(-8, 14, 20),
    },
    {
      id: "nh-2",
      user_id: uid(4),
      old_name: "합포궁수",
      new_name: "합포요정",
      changed_at: kstDateAt(-5, 19, 10),
    },
  ];

  // ── 점수 기록 (대표 예시) ─────────────────────────────
  const pointLogs: PointLog[] = [
    {
      id: "pl-1",
      user_id: uid(1),
      delta: 1,
      balance_after: 23,
      reason: "일요일 보스탐 참석 확인",
      actor_id: uid(1),
      created_at: kstDateAt(-1, 21, 5),
    },
  ];

  return {
    members,
    nicknameHistory,
    events,
    attendance,
    items,
    applications,
    rouletteLogs,
    settlements,
    payouts,
    pointLogs,
    defaultFeeRate: 0,
    demoVersion: DEMO_VERSION,
  };
}

/** 이번 주(월요일 시작)인지 */
export function isThisWeek(iso: string | null | undefined): boolean {
  if (!iso) return false;
  return getWeekKey(iso) === getWeekKey(Date.now());
}
