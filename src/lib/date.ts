/**
 * 날짜·요일 표기는 항상 `MM/DD(요일)` 형식 (예: 12/28(월))으로, 한국 시간(KST) 기준입니다.
 */
export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const pad2 = (n: number): string => String(n).padStart(2, "0");

interface KstParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
}

export function kstParts(input: string | Date | number): KstParts {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  const k = new Date(ms + KST_OFFSET_MS);
  return {
    year: k.getUTCFullYear(),
    month: k.getUTCMonth() + 1,
    day: k.getUTCDate(),
    weekday: k.getUTCDay(),
    hour: k.getUTCHours(),
    minute: k.getUTCMinutes(),
  };
}

/** 12/28(월) */
export function formatDate(input: string | Date | number): string {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  if (!Number.isFinite(ms)) return "-";
  const p = kstParts(ms);
  return `${pad2(p.month)}/${pad2(p.day)}(${WEEKDAYS[p.weekday]})`;
}

/** 12/28(월) 21:00 */
export function formatDateTime(input: string | Date | number): string {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  if (!Number.isFinite(ms)) return "-";
  const p = kstParts(ms);
  return `${formatDate(ms)} ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** 21:00 */
export function formatTime(input: string | Date | number): string {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  if (!Number.isFinite(ms)) return "-";
  const p = kstParts(ms);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** 이번 주 월요일 기준 주 키 (YYYY-MM-DD) */
export function getWeekKey(input: string | Date | number = Date.now()): string {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  const p = kstParts(ms);
  const kstMidnightUtc = Date.UTC(p.year, p.month - 1, p.day) - KST_OFFSET_MS;
  const mondayOffsetDays = (p.weekday + 6) % 7;
  const monday = kstParts(kstMidnightUtc - mondayOffsetDays * DAY_MS);
  return `${monday.year}-${pad2(monday.month)}-${pad2(monday.day)}`;
}

/** 이번 주 월요일(00:00 KST)과 일요일(24:00 KST)의 실제 UTC ms */
export function getWeekRange(input: string | Date | number = Date.now()): { startMs: number; endMs: number } {
  const ms = typeof input === "number" ? input : new Date(input).getTime();
  const p = kstParts(ms);
  const kstMidnightUtc = Date.UTC(p.year, p.month - 1, p.day) - KST_OFFSET_MS;
  const mondayOffsetDays = (p.weekday + 6) % 7;
  const startMs = kstMidnightUtc - mondayOffsetDays * DAY_MS;
  return { startMs, endMs: startMs + 7 * DAY_MS };
}

/** 오늘(KST) 기준 daysFromToday 일 뒤의 시각을 ISO 문자열로 */
export function kstDateAt(daysFromToday: number, hour: number, minute = 0): string {
  const p = kstParts(Date.now());
  const utc = Date.UTC(p.year, p.month - 1, p.day + daysFromToday, hour, minute, 0) - KST_OFFSET_MS;
  return new Date(utc).toISOString();
}

export const BOSS_HOURS = [3, 9, 15, 21] as const;

/** 다음 정규 보스 시각 (03:00 / 09:00 / 15:00 / 21:00 KST) */
export function getNextBoss(nowMs: number = Date.now()): { utcMs: number; hour: number } {
  const k = kstParts(nowMs);
  const kstDayStartUtc = Date.UTC(k.year, k.month - 1, k.day) - KST_OFFSET_MS;
  for (const hour of BOSS_HOURS) {
    const candidate = kstDayStartUtc + hour * 60 * 60 * 1000;
    if (candidate > nowMs) return { utcMs: candidate, hour };
  }
  return { utcMs: kstDayStartUtc + DAY_MS + BOSS_HOURS[0] * 60 * 60 * 1000, hour: BOSS_HOURS[0] };
}

export function formatCountdown(msRemaining: number): string {
  const total = Math.max(0, Math.floor(msRemaining / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}
