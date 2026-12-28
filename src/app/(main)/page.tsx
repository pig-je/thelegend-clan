"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  ChevronRight,
  Clock,
  Gift,
  Star,
  Wallet,
} from "lucide-react";
import { useClan } from "@/components/ClanProvider";
import { Alert, Badge, Card, InfoLine, PageTitle } from "@/components/ui";
import { formatCountdown, formatDate, formatTime, getNextBoss, getWeekKey } from "@/lib/date";
import { formatAdena } from "@/lib/settlement";

export default function HomePage() {
  const { state, currentUser } = useClan();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const nextBoss = getNextBoss(nowMs);
  const remaining = nextBoss.utcMs - nowMs;

  const thisWeek = getWeekKey(nowMs);
  const weekSettlementById = useMemo(() => {
    const map = new Map<string, (typeof state.settlements)[number]>();
    state.settlements.forEach((s) => {
      if (s.week_key === thisWeek) map.set(s.id, s);
    });
    return map;
  }, [state.settlements, thisWeek]);

  const myPayouts = state.payouts.filter(
    (p) => p.user_id === currentUser.id && weekSettlementById.has(p.settlement_id)
  );
  const myPaid = myPayouts.filter((p) => p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  const myPending = myPayouts.filter((p) => !p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  const myWeekTotal = myPaid + myPending;

  const openItems = state.items.filter((i) => i.status === "open");
  const openEvents = state.events.filter((e) => e.status === "open");
  const myAttendedOpen = openEvents.filter((e) =>
    state.attendance.some((a) => a.event_id === e.id && a.user_id === currentUser.id)
  ).length;

  const applicantCount = (itemId: string) =>
    state.applications.filter((a) => a.item_id === itemId && a.status !== "cancelled").length;
  const myApplied = (itemId: string) =>
    state.applications.some((a) => a.item_id === itemId && a.user_id === currentUser.id);

  return (
    <div className="space-y-5">
      <PageTitle title="오늘" subtitle={`${formatDate(nowMs)} · 전설 혈맹`} />

      {/* 내 점수 */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-bold text-body">내 보유 점수</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-[46px] font-extrabold leading-none text-brand">
                {currentUser.points}
              </span>
              <span className="text-xl font-bold text-ink">점</span>
            </p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-tint text-brand">
            <Star size={30} fill="currentColor" />
          </span>
        </div>
        <p className="mt-3 text-[16px] font-semibold text-body">
          아이템 지원 1회에 5점이 빠져요. 출석으로 점수를 모아 보세요.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link href="/attendance" className="btn-primary">
            <CalendarCheck size={22} /> 출석 체크하기
          </Link>
          <Link href="/items" className="btn-secondary">
            <Gift size={22} /> 지원 아이템 보기
          </Link>
        </div>
      </Card>

      {/* 다음 정규 보스 */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-bold text-body">다음 정규 보스</p>
            <p className="mt-1 text-3xl font-extrabold text-ink">{formatTime(nextBoss.utcMs)}</p>
            <p className="mt-1 text-[16px] font-semibold text-muted">
              {formatDate(nextBoss.utcMs)} · 03:00 / 09:00 / 15:00 / 21:00
            </p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Clock size={30} />
          </span>
        </div>
        <div className="mt-4 rounded-2xl bg-tint px-4 py-4 text-center">
          <p className="text-base font-bold text-blue-700">남은 시간</p>
          <p className="mt-1 text-[38px] font-extrabold leading-none tabular-nums tracking-wide text-brand">
            {formatCountdown(remaining)}
          </p>
        </div>
      </Card>

      {/* 이번 주 내 분배금 */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-bold text-body">이번 주 내 분배금</p>
            <p className="mt-1 text-[32px] font-extrabold leading-tight text-ink sm:text-4xl">
              {myWeekTotal.toLocaleString("ko-KR")}
              <span className="ml-1 text-xl font-bold text-ink">아데나</span>
            </p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Wallet size={30} />
          </span>
        </div>
        <div className="mt-3">
          <InfoLine label="지급 대기">{formatAdena(myPending)}</InfoLine>
          <InfoLine label="지급 완료">{formatAdena(myPaid)}</InfoLine>
        </div>
        <Link href="/settlement" className="btn-secondary mt-4">
          정산 내역 보기 <ChevronRight size={22} />
        </Link>
      </Card>

      {/* 지금 참석 확인 */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-bold text-body">지금 참석 확인할 수 있는 세션</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">
              {openEvents.length}개 세션 진행 중
            </p>
            <p className="mt-1 text-[16px] font-semibold text-muted">
              내가 참석 확인한 세션 {myAttendedOpen}개
            </p>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-tint text-brand">
            <CalendarCheck size={30} />
          </span>
        </div>
        <Link href="/attendance" className="btn-primary mt-4">
          지금 출석하러 가기 <ChevronRight size={22} />
        </Link>
      </Card>

      {/* 지원 진행 중 아이템 */}
      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-ink">지원 진행 중 아이템</h2>
          <Badge tone="blue">{openItems.length}개</Badge>
        </div>
        {openItems.length === 0 ? (
          <Alert tone="slate">지금 지원할 수 있는 아이템이 없어요.</Alert>
        ) : (
          <ul className="space-y-3">
            {openItems.map((item) => (
              <li key={item.id}>
                <Link
                  href="/items"
                  className="block rounded-2xl border-2 border-line p-4 transition-colors hover:border-blue-300 hover:bg-tint"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-extrabold leading-snug text-ink">{item.name}</p>
                      <p className="mt-1 text-[16px] font-semibold text-body">
                        습득 {formatDate(item.acquired_at)} · {formatAdena(item.sale_price)}
                      </p>
                      <p className="mt-0.5 text-base font-semibold text-muted">
                        지원자 {applicantCount(item.id)}명 · 5점 · 1인 1회
                      </p>
                    </div>
                    {myApplied(item.id) ? (
                      <Badge tone="green">지원함</Badge>
                    ) : (
                      <ChevronRight size={26} className="mt-1 shrink-0 text-muted" />
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
