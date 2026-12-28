"use client";

import { useMemo, useState } from "react";
import { CalendarCheck, CheckCircle2, Lock, Unlock, UserPlus, Volume2 } from "lucide-react";
import { useClan } from "@/components/ClanProvider";
import { Alert, Badge, Card, PageTitle, type Tone } from "@/components/ui";
import { formatDateTime } from "@/lib/date";
import { EVENT_TYPE_LABEL, EVENT_TYPE_POINTS } from "@/lib/labels";
import type { ClanEvent } from "@/lib/types";

const TYPE_TONE: Record<ClanEvent["type"], Tone> = {
  boss: "blue",
  siege: "amber",
  oman: "green",
  oman_standby: "slate",
};

const POINT_RULES: { label: string; points: number }[] = [
  { label: "일반 보스탐", points: 1 },
  { label: "공성전", points: 1 },
  { label: "오만", points: 1 },
  { label: "오만 대기조", points: 2 },
];

export default function AttendancePage() {
  const { state, currentUser, isAdminView, checkIn, toggleEventStatus } = useClan();
  const [banner, setBanner] = useState<{ tone: Tone; text: string } | null>(null);

  const openEvents = useMemo(
    () =>
      state.events
        .filter((e) => e.status === "open")
        .sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime()),
    [state.events]
  );
  const closedEvents = useMemo(
    () =>
      state.events
        .filter((e) => e.status === "closed")
        .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime()),
    [state.events]
  );

  const attendeesOf = (eventId: string) => state.attendance.filter((a) => a.event_id === eventId);
  const hasAttended = (eventId: string) =>
    state.attendance.some((a) => a.event_id === eventId && a.user_id === currentUser.id);

  const handleCheckIn = (ev: ClanEvent) => {
    const result = checkIn(ev.id);
    setBanner({ tone: result.ok ? "green" : "red", text: result.ok ? `✅ ${result.message}` : result.message });
  };

  return (
    <div className="space-y-5">
      <PageTitle title="출석" subtitle="출석 체크는 관리자만 할 수 있어요. 혈원은 내 출석·점수만 확인해요." />

      {banner ? (
        <Alert tone={banner.tone} className="text-xl">
          {banner.text}
        </Alert>
      ) : null}

      {/* 점수 규칙 */}
      <Card>
        <h2 className="text-xl font-extrabold text-ink">참석 점수</h2>
        <ul className="mt-3 space-y-2">
          {POINT_RULES.map((rule) => (
            <li key={rule.label} className="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3">
              <span className="text-lg font-bold text-ink">{rule.label}</span>
              <Badge tone="green">+{rule.points}점</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[16px] font-semibold text-body">
          같은 세션은 한 사람당 한 번만 점수를 받을 수 있어요.
          {isAdminView ? " 지금은 관리자 보기라서 직접 출석 체크·세션 마감을 할 수 있어요." : " 출석 체크는 관리자만 할 수 있어요."}
        </p>
      </Card>

      {/* 진행 중 세션 */}
      <div className="space-y-4">
        <h2 className="text-xl font-extrabold text-ink">진행 중인 세션</h2>
        {openEvents.length === 0 ? (
          <Alert tone="slate">지금 열려 있는 세션이 없어요. 관리자가 세션을 열면 여기에 보여요.</Alert>
        ) : (
          openEvents.map((ev) => {
            const attendees = attendeesOf(ev.id);
            const attended = hasAttended(ev.id);
            return (
              <Card key={ev.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TYPE_TONE[ev.type]}>{EVENT_TYPE_LABEL[ev.type]}</Badge>
                  <Badge tone="green">+{ev.points}점</Badge>
                </div>
                <h3 className="mt-3 text-2xl font-extrabold leading-snug text-ink">{ev.title}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-[17px] font-semibold text-body">
                  <CalendarCheck size={20} className="shrink-0 text-muted" />
                  {formatDateTime(ev.started_at)}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[17px] font-bold text-blue-700">
                  <Volume2 size={20} className="shrink-0" />
                  디스코드 음성채널: {ev.discord_channel_name}
                </p>
                <p className="mt-2 text-[16px] font-semibold text-muted">
                  지금 {attendees.length}명 참석 확인
                </p>

                {attended ? (
                  <div className="mt-4 flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-4 text-lg font-extrabold text-emerald-800">
                    <CheckCircle2 size={26} className="shrink-0" />
                    참석 확인 완료 (+{ev.points}점 받았어요)
                  </div>
                ) : isAdminView ? (
                  <button
                    type="button"
                    onClick={() => handleCheckIn(ev)}
                    className="btn-primary mt-4 min-h-[58px] text-xl"
                  >
                    <CheckCircle2 size={24} /> 관리자 출석 체크 (+{ev.points}점)
                  </button>
                ) : (
                  <div className="mt-4 flex items-center gap-2 rounded-2xl border-2 border-line bg-canvas px-4 py-4 text-lg font-bold text-body">
                    <Lock size={22} className="shrink-0 text-muted" />
                    관리자 출석 확인 대기 중
                  </div>
                )}

                {isAdminView ? (
                  <AdminSessionPanel
                    event={ev}
                    onBanner={(tone, text) => setBanner({ tone, text })}
                  />
                ) : null}
              </Card>
            );
          })
        )}
      </div>

      {/* 지난 세션 */}
      <div className="space-y-3">
        <h2 className="text-xl font-extrabold text-ink">지난 세션</h2>
        {closedEvents.map((ev) => {
          const attendees = attendeesOf(ev.id);
          const attended = hasAttended(ev.id);
          return (
            <Card key={ev.id} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={TYPE_TONE[ev.type]}>{EVENT_TYPE_LABEL[ev.type]}</Badge>
                    <span className="text-base font-bold text-muted">+{ev.points}점</span>
                  </div>
                  <p className="mt-2 text-lg font-extrabold text-ink">{ev.title}</p>
                  <p className="text-[16px] font-semibold text-body">{formatDateTime(ev.started_at)}</p>
                  <p className="mt-0.5 text-base font-semibold text-muted">참석 {attendees.length}명</p>
                </div>
                {attended ? <Badge tone="green">참석함</Badge> : <Badge tone="slate">불참</Badge>}
              </div>
              {isAdminView ? (
                <button
                  type="button"
                  onClick={() => {
                    toggleEventStatus(ev.id);
                    setBanner({ tone: "blue", text: `"${ev.title}" 세션을 다시 열었어요.` });
                  }}
                  className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-white px-4 text-base font-bold text-body hover:bg-tint sm:w-auto"
                >
                  <Unlock size={20} /> 세션 다시 열기
                </button>
              ) : null}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function AdminSessionPanel({
  event,
  onBanner,
}: {
  event: ClanEvent;
  onBanner: (tone: Tone, text: string) => void;
}) {
  const { state, addManualAttendance, toggleEventStatus, memberName } = useClan();
  const [userId, setUserId] = useState("");
  const [reason, setReason] = useState("");

  const attendees = state.attendance.filter((a) => a.event_id === event.id);
  const attendedIds = new Set(attendees.map((a) => a.user_id));
  const candidates = state.members.filter((m) => !attendedIds.has(m.id));

  const handleManualAdd = () => {
    const result = addManualAttendance(event.id, userId, reason);
    onBanner(result.ok ? "green" : "red", result.ok ? `✅ ${result.message}` : result.message);
    if (result.ok) {
      setUserId("");
      setReason("");
    }
  };

  return (
    <div className="mt-5 space-y-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[17px] font-extrabold text-amber-900">관리자 도구</p>
        <button
          type="button"
          onClick={() => {
            toggleEventStatus(event.id);
            onBanner(
              "blue",
              event.status === "open" ? `"${event.title}" 세션을 마감했어요.` : `"${event.title}" 세션을 다시 열었어요.`
            );
          }}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-amber-300 bg-white px-4 text-base font-bold text-amber-900 hover:bg-amber-100"
        >
          {event.status === "open" ? <Lock size={20} /> : <Unlock size={20} />}
          {event.status === "open" ? "세션 마감하기" : "세션 다시 열기"}
        </button>
      </div>

      <div>
        <p className="text-[16px] font-bold text-amber-900">참석 확인한 혈원 ({attendees.length}명)</p>
        {attendees.length === 0 ? (
          <p className="mt-1 text-[16px] font-semibold text-body">아직 참석 확인한 혈원이 없어요.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {attendees.map((a) => (
              <li key={a.id} className="rounded-xl bg-white px-3 py-2 text-[16px] font-semibold text-ink">
                <span className="font-extrabold">{memberName(a.user_id)}</span>
                <span className="ml-2 text-muted">
                  +{a.points_awarded}점 · {a.is_manual ? `수동 인정 (${a.manual_reason ?? "사유 없음"})` : "디스코드 확인"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-[16px] font-bold text-amber-900">수동 출석 인정 (사유 꼭 적기)</p>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          aria-label="수동 출석 인정할 혈원"
          className="field"
        >
          <option value="">혈원을 골라 주세요</option>
          {candidates.map((m) => (
            <option key={m.id} value={m.id}>
              {m.char_name} ({m.class_name} Lv.{m.level})
            </option>
          ))}
        </select>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="예) 디스코드 오류로 음성방 확인이 안 돼서"
          aria-label="수동 인정 사유"
          className="field"
        />
        <button
          type="button"
          onClick={handleManualAdd}
          disabled={!userId || reason.trim().length < 2}
          className="btn-amber"
        >
          <UserPlus size={22} /> 수동 출석 추가 (+{event.points}점)
        </button>
      </div>
    </div>
  );
}
