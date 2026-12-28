"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getWeekKey } from "@/lib/date";
import { buildInitialState, CURRENT_USER_ID, DEMO_VERSION } from "@/lib/mock-data";
import { generateSeed, pickIndexFromSeed } from "@/lib/roulette";
import { calculateSettlement } from "@/lib/settlement";
import type {
  Attendance,
  ClanState,
  ItemApplication,
  Member,
  NicknameHistory,
  PointLog,
  RouletteLog,
  Settlement,
  SettlementPayout,
  ViewMode,
} from "@/lib/types";

const STORAGE_KEY = "thelegend-clan-demo-v1";

export interface ActionResult {
  ok: boolean;
  message: string;
}

export interface ForfeitResult extends ActionResult {
  remaining: number;
}

interface ClanContextValue {
  state: ClanState;
  currentUser: Member;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  isAdminView: boolean;
  getMember: (id: string | null | undefined) => Member | undefined;
  memberName: (id: string | null | undefined) => string;
  resetDemo: () => void;
  checkIn: (eventId: string) => ActionResult;
  addManualAttendance: (eventId: string, userId: string, reason: string) => ActionResult;
  toggleEventStatus: (eventId: string) => void;
  applyForItem: (itemId: string) => ActionResult;
  getDrawPool: (itemId: string) => ItemApplication[];
  commitRoulette: (itemId: string, seed: string) => RouletteLog | null;
  forfeitWinner: (itemId: string) => ForfeitResult;
  setDefaultFeeRate: (rate: number) => ActionResult;
  setItemFeeRate: (itemId: string, rate: number | null) => void;
  toggleDeposit: (itemId: string) => void;
  confirmSettlement: (itemId: string) => ActionResult;
  markPayoutPaid: (payoutId: string) => void;
  changeNickname: (newName: string) => ActionResult;
}

const ClanContext = createContext<ClanContextValue | null>(null);

function sortPool(apps: ItemApplication[]): ItemApplication[] {
  return [...apps].sort((a, b) => {
    const t = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (t !== 0) return t;
    return a.id.localeCompare(b.id);
  });
}

export function ClanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ClanState | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("member");

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ClanState;
        if (parsed && parsed.demoVersion === DEMO_VERSION && Array.isArray(parsed.members)) {
          setState(parsed);
          return;
        }
      }
    } catch {
      // 저장 데이터를 읽지 못하면 새 데모 데이터로 시작합니다.
    }
    setState(buildInitialState());
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 저장 공간을 쓸 수 없어도 화면 동작은 계속됩니다.
    }
  }, [state]);

  const commit = useCallback((next: ClanState) => {
    setState(next);
  }, []);

  const resetDemo = useCallback(() => {
    setState(buildInitialState());
    setViewMode("member");
  }, []);

  const currentUser = useMemo<Member | null>(() => {
    if (!state) return null;
    return state.members.find((m) => m.id === CURRENT_USER_ID) ?? state.members[0] ?? null;
  }, [state]);

  const getMember = useCallback(
    (id: string | null | undefined): Member | undefined => {
      if (!state || !id) return undefined;
      return state.members.find((m) => m.id === id);
    },
    [state]
  );

  const memberName = useCallback(
    (id: string | null | undefined): string => {
      return getMember(id)?.char_name ?? "알 수 없음";
    },
    [getMember]
  );

  const checkIn = useCallback(
    (eventId: string): ActionResult => {
      if (!state || !currentUser) return { ok: false, message: "데이터를 불러오는 중이에요." };
      const ev = state.events.find((e) => e.id === eventId);
      if (!ev) return { ok: false, message: "세션을 찾을 수 없어요." };
      if (ev.status !== "open") return { ok: false, message: "이미 마감된 세션이에요." };
      if (state.attendance.some((a) => a.event_id === eventId && a.user_id === currentUser.id)) {
        return { ok: false, message: "이미 참석 확인을 마친 세션이에요." };
      }
      if (!currentUser.discord_id) {
        return { ok: false, message: "디스코드 연동을 먼저 해야 참석 확인을 할 수 있어요." };
      }
      const now = new Date().toISOString();
      const attendance: Attendance = {
        id: `att-${state.attendance.length + 1}-${Date.now()}`,
        event_id: eventId,
        user_id: currentUser.id,
        points_awarded: ev.points,
        is_manual: false,
        manual_reason: null,
        verified_by_discord: true,
        verified_at: now,
      };
      const nextPoints = currentUser.points + ev.points;
      const pointLog: PointLog = {
        id: `pl-${state.pointLogs.length + 1}-${Date.now()}`,
        user_id: currentUser.id,
        delta: ev.points,
        balance_after: nextPoints,
        reason: `${ev.title} 참석 확인`,
        actor_id: currentUser.id,
        created_at: now,
      };
      commit({
        ...state,
        attendance: [...state.attendance, attendance],
        members: state.members.map((m) => (m.id === currentUser.id ? { ...m, points: nextPoints } : m)),
        pointLogs: [...state.pointLogs, pointLog],
      });
      return {
        ok: true,
        message: `출석 완료! +${ev.points}점 적립됐어요. (보유 ${nextPoints}점)`,
      };
    },
    [state, currentUser, commit]
  );

  const addManualAttendance = useCallback(
    (eventId: string, userId: string, reason: string): ActionResult => {
      if (!state) return { ok: false, message: "데이터를 불러오는 중이에요." };
      const ev = state.events.find((e) => e.id === eventId);
      const target = state.members.find((m) => m.id === userId);
      if (!ev || !target) return { ok: false, message: "세션이나 혈원을 찾을 수 없어요." };
      const trimmed = reason.trim();
      if (trimmed.length < 2) return { ok: false, message: "수동 인정 사유를 꼭 적어 주세요." };
      if (state.attendance.some((a) => a.event_id === eventId && a.user_id === userId)) {
        return { ok: false, message: `${target.char_name}님은 이미 참석 처리됐어요.` };
      }
      const now = new Date().toISOString();
      const attendance: Attendance = {
        id: `att-${state.attendance.length + 1}-${Date.now()}`,
        event_id: eventId,
        user_id: userId,
        points_awarded: ev.points,
        is_manual: true,
        manual_reason: trimmed,
        verified_by_discord: false,
        verified_at: now,
      };
      const nextPoints = target.points + ev.points;
      const pointLog: PointLog = {
        id: `pl-${state.pointLogs.length + 1}-${Date.now()}`,
        user_id: userId,
        delta: ev.points,
        balance_after: nextPoints,
        reason: `수동 출석 인정: ${trimmed}`,
        actor_id: currentUser?.id ?? userId,
        created_at: now,
      };
      commit({
        ...state,
        attendance: [...state.attendance, attendance],
        members: state.members.map((m) => (m.id === userId ? { ...m, points: nextPoints } : m)),
        pointLogs: [...state.pointLogs, pointLog],
      });
      return {
        ok: true,
        message: `${target.char_name}님에게 +${ev.points}점을 수동으로 적립했어요.`,
      };
    },
    [state, currentUser, commit]
  );

  const toggleEventStatus = useCallback(
    (eventId: string) => {
      if (!state) return;
      commit({
        ...state,
        events: state.events.map((e) =>
          e.id === eventId
            ? {
                ...e,
                status: e.status === "open" ? "closed" : "open",
                closed_at: e.status === "open" ? new Date().toISOString() : null,
              }
            : e
        ),
      });
    },
    [state, commit]
  );

  const applyForItem = useCallback(
    (itemId: string): ActionResult => {
      if (!state || !currentUser) return { ok: false, message: "데이터를 불러오는 중이에요." };
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return { ok: false, message: "아이템을 찾을 수 없어요." };
      if (item.status !== "open") return { ok: false, message: "지원이 마감된 아이템이에요." };
      if (state.applications.some((a) => a.item_id === itemId && a.user_id === currentUser.id)) {
        return { ok: false, message: "이미 지원한 아이템이에요. 1인 1회만 지원할 수 있어요." };
      }
      if (currentUser.points < 5) {
        return {
          ok: false,
          message: `점수가 부족해요. 지금 ${currentUser.points}점인데 5점이 필요해요.`,
        };
      }
      const now = new Date().toISOString();
      const nextPoints = currentUser.points - 5;
      const application: ItemApplication = {
        id: `app-${state.applications.length + 1}-${Date.now()}`,
        item_id: itemId,
        user_id: currentUser.id,
        points_spent: 5,
        status: "applied",
        created_at: now,
      };
      const pointLog: PointLog = {
        id: `pl-${state.pointLogs.length + 1}-${Date.now()}`,
        user_id: currentUser.id,
        delta: -5,
        balance_after: nextPoints,
        reason: `아이템 지원: ${item.name}`,
        actor_id: currentUser.id,
        created_at: now,
      };
      commit({
        ...state,
        applications: [...state.applications, application],
        members: state.members.map((m) => (m.id === currentUser.id ? { ...m, points: nextPoints } : m)),
        pointLogs: [...state.pointLogs, pointLog],
      });
      return {
        ok: true,
        message: `지원 완료! 5점이 차감됐어요. (보유 ${nextPoints}점)`,
      };
    },
    [state, currentUser, commit]
  );

  const getDrawPool = useCallback(
    (itemId: string): ItemApplication[] => {
      if (!state) return [];
      return sortPool(
        state.applications.filter(
          (a) => a.item_id === itemId && (a.status === "applied" || a.status === "lost")
        )
      );
    },
    [state]
  );

  const commitRoulette = useCallback(
    (itemId: string, seed: string): RouletteLog | null => {
      if (!state) return null;
      const pool = sortPool(
        state.applications.filter(
          (a) => a.item_id === itemId && (a.status === "applied" || a.status === "lost")
        )
      );
      if (pool.length === 0) return null;
      const idx = pickIndexFromSeed(seed, pool.length);
      if (idx < 0) return null;
      const winner = pool[idx];
      const priorLogs = state.rouletteLogs.filter((l) => l.item_id === itemId);
      const round = priorLogs.reduce((max, l) => Math.max(max, l.round), 0) + 1;
      const excludedIds = state.applications
        .filter((a) => a.item_id === itemId && a.status === "forfeited")
        .map((a) => a.user_id);
      const log: RouletteLog = {
        id: `rl-${state.rouletteLogs.length + 1}-${Date.now()}`,
        item_id: itemId,
        round,
        seed,
        applicants_json: pool.map((a) => ({
          user_id: a.user_id,
          char_name: memberName(a.user_id),
        })),
        excluded_user_ids_json: excludedIds,
        winner_id: winner.user_id,
        drawn_by: currentUser?.id ?? "system",
        drawn_at: new Date().toISOString(),
      };
      commit({
        ...state,
        rouletteLogs: [...state.rouletteLogs, log],
        applications: state.applications.map((a) => {
          if (a.item_id !== itemId) return a;
          if (a.status !== "applied" && a.status !== "lost") return a;
          return { ...a, status: a.user_id === winner.user_id ? "won" : "lost" };
        }),
        items: state.items.map((i) =>
          i.id === itemId ? { ...i, status: "drawn", winner_id: winner.user_id } : i
        ),
      });
      return log;
    },
    [state, currentUser, commit, memberName]
  );

  const forfeitWinner = useCallback(
    (itemId: string): ForfeitResult => {
      if (!state) return { ok: false, message: "데이터를 불러오는 중이에요.", remaining: 0 };
      const item = state.items.find((i) => i.id === itemId);
      if (!item || item.status !== "drawn" || !item.winner_id) {
        return { ok: false, message: "포기 처리할 당첨자가 없어요.", remaining: 0 };
      }
      const winnerId = item.winner_id;
      const remaining = state.applications.filter(
        (a) => a.item_id === itemId && (a.status === "applied" || a.status === "lost")
      ).length;
      commit({
        ...state,
        applications: state.applications.map((a) =>
          a.item_id === itemId && a.user_id === winnerId && a.status === "won"
            ? { ...a, status: "forfeited" }
            : a
        ),
        items: state.items.map((i) =>
          i.id === itemId ? { ...i, status: "forfeited", winner_id: null } : i
        ),
      });
      return {
        ok: true,
        remaining,
        message:
          remaining > 0
            ? `${memberName(winnerId)}님을 포기 처리했어요. 기존 지원자 ${remaining}명 중에서 다시 뽑아요.`
            : `${memberName(winnerId)}님을 포기 처리했어요. 다시 뽑을 기존 지원자가 없어요.`,
      };
    },
    [state, commit, memberName]
  );

  const setDefaultFeeRate = useCallback(
    (rate: number): ActionResult => {
      if (!state) return { ok: false, message: "데이터를 불러오는 중이에요." };
      if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
        return { ok: false, message: "공제율은 0~100 사이 숫자로 넣어 주세요." };
      }
      commit({ ...state, defaultFeeRate: rate });
      return { ok: true, message: `기본 공제율을 ${rate}%로 저장했어요.` };
    },
    [state, commit]
  );

  const setItemFeeRate = useCallback(
    (itemId: string, rate: number | null) => {
      if (!state) return;
      commit({
        ...state,
        items: state.items.map((i) => (i.id === itemId ? { ...i, fee_rate: rate } : i)),
      });
    },
    [state, commit]
  );

  const toggleDeposit = useCallback(
    (itemId: string) => {
      if (!state) return;
      commit({
        ...state,
        items: state.items.map((i) =>
          i.id === itemId
            ? { ...i, deposited_at: i.deposited_at ? null : new Date().toISOString() }
            : i
        ),
      });
    },
    [state, commit]
  );

  const confirmSettlement = useCallback(
    (itemId: string): ActionResult => {
      if (!state) return { ok: false, message: "데이터를 불러오는 중이에요." };
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return { ok: false, message: "아이템을 찾을 수 없어요." };
      if (item.status === "settled" || state.settlements.some((s) => s.item_id === itemId)) {
        return { ok: false, message: "이미 정산을 확정한 아이템이에요." };
      }
      if (!item.sold_at) return { ok: false, message: "판매가 끝난 아이템만 정산할 수 있어요." };
      if (!item.deposited_at) {
        return { ok: false, message: "먼저 당첨자 입금 확인을 눌러 주세요." };
      }
      const participantIds = Array.from(
        new Set(
          state.attendance.filter((a) => a.event_id === item.source_event_id).map((a) => a.user_id)
        )
      );
      if (participantIds.length === 0) {
        return { ok: false, message: "출석한 참석자가 없어서 정산할 수 없어요." };
      }
      const feeRate = item.fee_rate ?? state.defaultFeeRate;
      const calc = calculateSettlement(item.sale_price, feeRate, participantIds.length);
      const now = new Date().toISOString();
      const settlementId = `st-${state.settlements.length + 1}-${Date.now()}`;
      const settlement: Settlement = {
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
        settled_by: currentUser?.id ?? "system",
        settled_at: now,
      };
      const newPayouts: SettlementPayout[] = participantIds.map((userId, n) => ({
        id: `po-${state.payouts.length + n + 1}-${Date.now()}`,
        settlement_id: settlementId,
        item_id: item.id,
        user_id: userId,
        amount: calc.perPerson,
        is_paid: false,
        paid_at: null,
        paid_by: null,
      }));
      commit({
        ...state,
        settlements: [...state.settlements, settlement],
        payouts: [...state.payouts, ...newPayouts],
        items: state.items.map((i) =>
          i.id === itemId ? { ...i, status: "settled", fee_rate: feeRate } : i
        ),
      });
      return {
        ok: true,
        message: `정산을 확정했어요. 참석자 ${calc.participantCount}명에게 1인당 ${calc.perPerson.toLocaleString("ko-KR")} 아데나가 배정됐어요.`,
      };
    },
    [state, currentUser, commit]
  );

  const markPayoutPaid = useCallback(
    (payoutId: string) => {
      if (!state) return;
      const now = new Date().toISOString();
      commit({
        ...state,
        payouts: state.payouts.map((p) =>
          p.id === payoutId && !p.is_paid
            ? { ...p, is_paid: true, paid_at: now, paid_by: currentUser?.id ?? null }
            : p
        ),
      });
    },
    [state, currentUser, commit]
  );

  const changeNickname = useCallback(
    (newName: string): ActionResult => {
      if (!state || !currentUser) return { ok: false, message: "데이터를 불러오는 중이에요." };
      const trimmed = newName.trim();
      if (trimmed.length < 2 || trimmed.length > 12) {
        return { ok: false, message: "닉네임은 2~12글자로 정해 주세요." };
      }
      if (/\s/.test(trimmed)) {
        return { ok: false, message: "닉네임에는 공백을 넣을 수 없어요." };
      }
      if (trimmed === currentUser.char_name) {
        return { ok: false, message: "지금 쓰고 있는 닉네임과 같아요." };
      }
      const lower = trimmed.toLowerCase();
      if (state.members.some((m) => m.id !== currentUser.id && m.char_name.toLowerCase() === lower)) {
        return { ok: false, message: "이미 다른 혈원이 쓰고 있는 닉네임이에요." };
      }
      const history: NicknameHistory = {
        id: `nh-${state.nicknameHistory.length + 1}-${Date.now()}`,
        user_id: currentUser.id,
        old_name: currentUser.char_name,
        new_name: trimmed,
        changed_at: new Date().toISOString(),
      };
      commit({
        ...state,
        members: state.members.map((m) =>
          m.id === currentUser.id ? { ...m, char_name: trimmed } : m
        ),
        nicknameHistory: [...state.nicknameHistory, history],
      });
      return {
        ok: true,
        message: `닉네임을 "${trimmed}"(으)로 바꿨어요. 점수·참석·분배금 기록은 그대로 이어져요.`,
      };
    },
    [state, currentUser, commit]
  );

  const value = useMemo<ClanContextValue | null>(() => {
    if (!state || !currentUser) return null;
    return {
      state,
      currentUser,
      viewMode,
      setViewMode,
      isAdminView: viewMode === "admin",
      getMember,
      memberName,
      resetDemo,
      checkIn,
      addManualAttendance,
      toggleEventStatus,
      applyForItem,
      getDrawPool,
      commitRoulette,
      forfeitWinner,
      setDefaultFeeRate,
      setItemFeeRate,
      toggleDeposit,
      confirmSettlement,
      markPayoutPaid,
      changeNickname,
    };
  }, [
    state,
    currentUser,
    viewMode,
    getMember,
    memberName,
    resetDemo,
    checkIn,
    addManualAttendance,
    toggleEventStatus,
    applyForItem,
    getDrawPool,
    commitRoulette,
    forfeitWinner,
    setDefaultFeeRate,
    setItemFeeRate,
    toggleDeposit,
    confirmSettlement,
    markPayoutPaid,
    changeNickname,
  ]);

  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <p className="text-lg font-semibold text-body">혈맹 정보를 불러오는 중이에요...</p>
      </div>
    );
  }

  return <ClanContext.Provider value={value}>{children}</ClanContext.Provider>;
}

export function useClan(): ClanContextValue {
  const ctx = useContext(ClanContext);
  if (!ctx) throw new Error("useClan must be used inside ClanProvider");
  return ctx;
}

export { generateSeed };
