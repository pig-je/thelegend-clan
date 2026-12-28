import type { ClassName, EventType, ItemStatus, Role } from "./types";

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  boss: "일반 보스탐",
  siege: "공성전",
  oman: "오만",
  oman_standby: "오만 대기조",
};

export const EVENT_TYPE_POINTS: Record<EventType, number> = {
  boss: 1,
  siege: 1,
  oman: 1,
  oman_standby: 2,
};

export const ROLE_LABEL: Record<Role, string> = {
  member: "혈원",
  admin: "관리자",
  super_admin: "초관리자",
};

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  open: "지원 진행 중",
  closed: "마감 · 추첨 대기",
  drawn: "당첨 완료",
  forfeited: "포기 · 재추첨 대기",
  settled: "정산 완료",
};

export const CLASS_STYLE: Record<ClassName, { bg: string; text: string; ring: string }> = {
  군주: { bg: "bg-amber-100", text: "text-amber-800", ring: "bg-amber-500" },
  기사: { bg: "bg-blue-100", text: "text-blue-800", ring: "bg-blue-500" },
  요정: { bg: "bg-emerald-100", text: "text-emerald-800", ring: "bg-emerald-500" },
  법사: { bg: "bg-violet-100", text: "text-violet-800", ring: "bg-violet-500" },
  도적: { bg: "bg-rose-100", text: "text-rose-800", ring: "bg-rose-500" },
};
