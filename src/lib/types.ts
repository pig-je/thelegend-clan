export type Role = "member" | "admin" | "super_admin";

export type ClassName = "군주" | "기사" | "요정" | "법사" | "도적";

export const CLASSES: ClassName[] = ["군주", "기사", "요정", "법사", "도적"];

export type EventType = "boss" | "siege" | "oman" | "oman_standby";

export type EventStatus = "open" | "closed";

export type ItemStatus = "open" | "closed" | "drawn" | "forfeited" | "settled";

export type ApplicationStatus = "applied" | "won" | "lost" | "forfeited" | "cancelled";

export type ViewMode = "member" | "admin";

export interface Member {
  id: string;
  login_id: string;
  email: string;
  char_name: string;
  role: Role;
  class_name: ClassName;
  level: number;
  is_alt: boolean;
  main_user_id: string | null;
  discord_id: string | null;
  discord_nick: string | null;
  points: number;
  skills: string[];
  gear: string[];
  created_at: string;
}

export interface NicknameHistory {
  id: string;
  user_id: string;
  old_name: string;
  new_name: string;
  changed_at: string;
}

export interface ClanEvent {
  id: string;
  type: EventType;
  title: string;
  points: number;
  discord_channel_id: string;
  discord_channel_name: string;
  status: EventStatus;
  started_at: string;
  closed_at: string | null;
  created_by: string;
}

export interface Attendance {
  id: string;
  event_id: string;
  user_id: string;
  points_awarded: number;
  is_manual: boolean;
  manual_reason: string | null;
  verified_by_discord: boolean;
  verified_at: string;
}

export interface ClanItem {
  id: string;
  source_event_id: string;
  name: string;
  sale_price: number;
  fee_rate: number | null;
  acquired_at: string;
  sold_at: string | null;
  deposited_at: string | null;
  status: ItemStatus;
  winner_id: string | null;
  created_at: string;
}

export interface ItemApplication {
  id: string;
  item_id: string;
  user_id: string;
  points_spent: number;
  status: ApplicationStatus;
  created_at: string;
}

export interface RouletteApplicant {
  user_id: string;
  char_name: string;
}

export interface RouletteLog {
  id: string;
  item_id: string;
  round: number;
  seed: string;
  applicants_json: RouletteApplicant[];
  excluded_user_ids_json: string[];
  winner_id: string;
  drawn_by: string;
  drawn_at: string;
}

export interface Settlement {
  id: string;
  item_id: string;
  item_name: string;
  source_event_id: string;
  acquired_at: string;
  sold_at: string;
  sale_price: number;
  fee_rate: number;
  fee_amount: number;
  distributable: number;
  participant_count: number;
  per_person: number;
  remainder: number;
  week_key: string;
  settled_by: string;
  settled_at: string;
}

export interface SettlementPayout {
  id: string;
  settlement_id: string;
  item_id: string;
  user_id: string;
  amount: number;
  is_paid: boolean;
  paid_at: string | null;
  paid_by: string | null;
}

export interface PointLog {
  id: string;
  user_id: string;
  delta: number;
  balance_after: number;
  reason: string;
  actor_id: string;
  created_at: string;
}

export interface ClanState {
  members: Member[];
  nicknameHistory: NicknameHistory[];
  events: ClanEvent[];
  attendance: Attendance[];
  items: ClanItem[];
  applications: ItemApplication[];
  rouletteLogs: RouletteLog[];
  settlements: Settlement[];
  payouts: SettlementPayout[];
  pointLogs: PointLog[];
  defaultFeeRate: number;
  demoVersion: number;
}
