"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Dices,
  Gift,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { useClan } from "@/components/ClanProvider";
import { RouletteModal } from "@/components/RouletteModal";
import { Alert, Badge, Card, InfoLine, Modal, PageTitle, type Tone } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/date";
import { EVENT_TYPE_LABEL, ITEM_STATUS_LABEL } from "@/lib/labels";
import { formatAdena } from "@/lib/settlement";
import type { ClanItem } from "@/lib/types";

type TabKey = "open" | "pending" | "done";

const TABS: { key: TabKey; label: string; lines: string[] }[] = [
  { key: "open", label: "진행 중", lines: ["진행 중"] },
  { key: "pending", label: "마감·추첨 대기", lines: ["마감·추첨", "대기"] },
  { key: "done", label: "당첨 완료", lines: ["당첨 완료"] },
];

function statusTone(status: ClanItem["status"]): Tone {
  switch (status) {
    case "open":
      return "blue";
    case "closed":
      return "amber";
    case "forfeited":
      return "red";
    case "drawn":
      return "green";
    case "settled":
      return "slate";
  }
}

export default function ItemsPage() {
  const {
    state,
    currentUser,
    isAdminView,
    applyForItem,
    forfeitWinner,
    getDrawPool,
    memberName,
  } = useClan();

  const [tab, setTab] = useState<TabKey>("open");
  const [banner, setBanner] = useState<{ tone: Tone; text: string } | null>(null);
  const [applyItemId, setApplyItemId] = useState<string | null>(null);
  const [forfeitItemId, setForfeitItemId] = useState<string | null>(null);
  const [rouletteItemId, setRouletteItemId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const open: ClanItem[] = [];
    const pending: ClanItem[] = [];
    const done: ClanItem[] = [];
    state.items.forEach((item) => {
      if (item.status === "open") open.push(item);
      else if (item.status === "closed" || item.status === "forfeited") pending.push(item);
      else done.push(item);
    });
    const byNewest = (a: ClanItem, b: ClanItem) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    return {
      open: open.sort(byNewest),
      pending: pending.sort(byNewest),
      done: done.sort(byNewest),
    };
  }, [state.items]);

  const visibleItems = grouped[tab];
  const applyItem = applyItemId ? state.items.find((i) => i.id === applyItemId) ?? null : null;
  const forfeitItem = forfeitItemId ? state.items.find((i) => i.id === forfeitItemId) ?? null : null;
  const rouletteItem = rouletteItemId
    ? state.items.find((i) => i.id === rouletteItemId) ?? null
    : null;

  const applicantCount = (itemId: string) =>
    state.applications.filter((a) => a.item_id === itemId && a.status !== "cancelled").length;
  const myApplication = (itemId: string) =>
    state.applications.find((a) => a.item_id === itemId && a.user_id === currentUser.id);
  const logsOf = (itemId: string) =>
    state.rouletteLogs
      .filter((l) => l.item_id === itemId)
      .sort((a, b) => a.round - b.round);
  const sourceEventTitle = (eventId: string) => {
    const ev = state.events.find((e) => e.id === eventId);
    return ev ? `${EVENT_TYPE_LABEL[ev.type]} · ${ev.title}` : "출처 없음";
  };

  const handleConfirmApply = () => {
    if (!applyItem) return;
    const result = applyForItem(applyItem.id);
    setBanner({
      tone: result.ok ? "green" : "red",
      text: result.ok ? `✅ ${result.message}` : result.message,
    });
    setApplyItemId(null);
    if (result.ok) setTab("open");
  };

  const handleConfirmForfeit = () => {
    if (!forfeitItem) return;
    const result = forfeitWinner(forfeitItem.id);
    setBanner({
      tone: result.ok ? "amber" : "red",
      text: result.ok ? `✅ ${result.message}` : result.message,
    });
    setForfeitItemId(null);
    if (result.ok && result.remaining > 0) {
      setRouletteItemId(forfeitItem.id);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle title="지원 · 룰렛" subtitle="경매 없이, 점수로 지원하고 룰렛으로 뽑아요." />

      {banner ? (
        <Alert tone={banner.tone} className="text-xl">
          {banner.text}
        </Alert>
      ) : null}

      {/* 규칙 안내 */}
      <Card>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-ink">지원 규칙 꼭 확인!</h2>
          <span className="rounded-full border border-blue-200 bg-tint px-3.5 py-1.5 text-lg font-extrabold text-brand">
            내 점수 {currentUser.points}점
          </span>
        </div>
        <ul className="mt-3 space-y-2 text-[17px] font-bold text-body">
          <li className="rounded-2xl bg-canvas px-4 py-3">① 한 아이템에 1인 1회만 지원할 수 있어요.</li>
          <li className="rounded-2xl bg-canvas px-4 py-3">② 지원하면 5점이 바로 빠져요.</li>
          <li className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-900">
            ③ 떨어지거나 취소해도 5점은 돌려받지 못해요.
          </li>
        </ul>
      </Card>

      {/* 룰렛 바로가기 배너 (어느 탭에서든 룰렛 바로 찾게) */}
      {tab !== "pending" && grouped.pending.length > 0 ? (
        <button
          type="button"
          onClick={() => setTab("pending")}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-brand bg-tint px-5 py-3 text-left transition-colors hover:bg-blue-100"
        >
          <span className="flex items-center gap-2.5 text-lg font-extrabold text-brand">
            <Dices size={26} className="shrink-0" />
            룰렛 추첨 대기 {grouped.pending.length}개 있어요!
          </span>
          <span className="shrink-0 rounded-full bg-brand px-3.5 py-1 text-base font-extrabold text-white">
            바로 열기 →
          </span>
        </button>
      ) : null}

      {/* 탭 */}
      <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="아이템 상태 탭">
        {TABS.map((t) => {
          const count =
            t.key === "open"
              ? grouped.open.length
              : t.key === "pending"
                ? grouped.pending.length
                : grouped.done.length;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-label={t.label}
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`min-h-[68px] rounded-2xl border-2 px-1 py-2 text-center transition-colors ${
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-white text-body hover:bg-tint"
              }`}
            >
              <span className="block text-base font-extrabold leading-tight sm:text-lg">
                {t.lines.map((line, idx) => (
                  <span key={idx} className="block">
                    {line}
                  </span>
                ))}
              </span>
              <span className={`mt-0.5 block text-base font-bold ${active ? "text-blue-100" : "text-muted"}`}>
                {count}개
              </span>
            </button>
          );
        })}
      </div>

      {/* 아이템 목록 */}
      {visibleItems.length === 0 ? (
        <Alert tone="slate">이 칸에 해당하는 아이템이 없어요.</Alert>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((item) => {
            const applicantTotal = applicantCount(item.id);
            const mine = myApplication(item.id);
            const pool = getDrawPool(item.id);
            const logs = logsOf(item.id);
            const winnerName = item.winner_id ? memberName(item.winner_id) : null;
            const iWon = item.winner_id === currentUser.id;

            return (
              <Card key={item.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(item.status)}>{ITEM_STATUS_LABEL[item.status]}</Badge>
                  {item.status === "drawn" && item.sold_at ? (
                    <Badge tone="blue">판매 완료 · 정산 대기</Badge>
                  ) : null}
                </div>
                <h3 className="mt-3 text-2xl font-extrabold leading-snug text-ink">{item.name}</h3>

                <div className="mt-2">
                  <InfoLine label="습득 일시">{formatDateTime(item.acquired_at)}</InfoLine>
                  <InfoLine label="보스 이름">{sourceEventTitle(item.source_event_id)}</InfoLine>
                  <InfoLine label="판매가">{formatAdena(item.sale_price)}</InfoLine>
                  <InfoLine label="지원자">{applicantTotal}명</InfoLine>
                  {mine ? (
                    <InfoLine label="내 지원">
                      {mine.status === "won"
                        ? "당첨됐어요"
                        : mine.status === "forfeited"
                          ? "포기 처리됨"
                          : mine.status === "lost"
                            ? "아쉽게 떨어졌어요"
                            : "지원 완료 (5점 사용)"}
                    </InfoLine>
                  ) : null}
                </div>

                {/* 진행 중 */}
                {item.status === "open" ? (
                  mine ? (
                    <div className="mt-4 flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-4 text-lg font-extrabold text-emerald-800">
                      <BadgeCheck size={26} className="shrink-0" /> 지원 완료 · 5점 사용
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2">
                      <button
                        type="button"
                        onClick={() => setApplyItemId(item.id)}
                        disabled={currentUser.points < 5}
                        className="btn-primary min-h-[58px] text-xl"
                      >
                        <Gift size={24} /> 지원하기 (-5점)
                      </button>
                      {currentUser.points < 5 ? (
                        <p className="text-center text-[16px] font-bold text-red-600">
                          점수가 부족해요. 지금 {currentUser.points}점 / 필요 5점
                        </p>
                      ) : (
                        <p className="text-center text-base font-semibold text-muted">
                          누르면 확인 창이 한 번 더 떠요. 지원한 5점은 돌려받을 수 없어요.
                        </p>
                      )}
                    </div>
                  )
                ) : null}

                {/* 마감 · 추첨 대기 */}
                {item.status === "closed" || item.status === "forfeited" ? (
                  <div className="mt-4 space-y-3">
                    {applicantTotal === 0 ? (
                      <Alert tone="slate">아직 지원자가 없어요. 다음에 다시 모집해요.</Alert>
                    ) : (
                      <p className="text-[17px] font-semibold text-body">
                        지원자 {applicantTotal}명 · 관리자가 룰렛으로 뽑을 차례예요.
                      </p>
                    )}
                    {isAdminView ? (
                      <button
                        type="button"
                        onClick={() => setRouletteItemId(item.id)}
                        disabled={pool.length === 0}
                        className="btn-primary min-h-[58px] text-xl"
                      >
                        <Dices size={24} /> 룰렛 돌리기
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => setRouletteItemId(item.id)}
                          disabled={pool.length === 0}
                          className="btn-secondary min-h-[56px] text-lg"
                        >
                          <Dices size={24} /> 룰렛 화면 보기 ({pool.length}명)
                        </button>
                        <p className="text-center text-base font-semibold text-muted">
                          실제 당첨 추첨은 상단 &lsquo;관리자 보기&rsquo;에서 돌릴 수 있어요.
                        </p>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* 당첨 완료 */}
                {item.status === "drawn" || item.status === "settled" ? (
                  <div className="mt-4 space-y-3">
                    {winnerName ? (
                      <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-4">
                        <p className="flex items-center gap-2 text-[16px] font-extrabold text-emerald-800">
                          <Trophy size={22} /> 당첨자
                        </p>
                        <p className="mt-0.5 text-2xl font-extrabold text-emerald-900">
                          {winnerName}
                          {iWon ? " (나!)" : ""}
                        </p>
                        {item.sold_at ? (
                          <p className="mt-1 text-[16px] font-bold text-emerald-800">
                            판매 완료 {formatDate(item.sold_at)} · {formatAdena(item.sale_price)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[16px] font-semibold text-emerald-800">
                            아직 판매 전이에요. 당첨자가 구매를 포기하면 다시 뽑을 수 있어요.
                          </p>
                        )}
                      </div>
                    ) : (
                      <Alert tone="amber">당첨자가 아직 정해지지 않았어요.</Alert>
                    )}

                    {mine && mine.status === "lost" ? (
                      <p className="text-[16px] font-semibold text-muted">
                        내 지원 결과: 아쉽게 떨어졌어요. (사용한 5점은 돌려받지 않아요)
                      </p>
                    ) : null}

                    {isAdminView && item.status === "drawn" && item.winner_id && !item.sold_at ? (
                      pool.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setForfeitItemId(item.id)}
                          className="btn-amber min-h-[56px]"
                        >
                          <RotateCcw size={22} /> 포기 처리 → 기존 지원자 재추첨
                        </button>
                      ) : (
                        <Alert tone="slate">
                          포기 처리해도 다시 뽑을 기존 지원자가 없어요.
                        </Alert>
                      )
                    ) : null}

                    {applicantTotal > 0 ? (
                      <button
                        type="button"
                        onClick={() => setRouletteItemId(item.id)}
                        className="btn-secondary min-h-[54px] text-lg"
                      >
                        <Dices size={22} /> 4종 룰렛 다시 돌려보기 (데모)
                      </button>
                    ) : null}

                    {isAdminView && item.status === "drawn" && item.sold_at ? (
                      <Alert tone="blue">
                        판매가 끝났어요. [정산] 탭에서 입금 확인 후 정산을 확정해 주세요.
                      </Alert>
                    ) : null}
                  </div>
                ) : null}

                {/* 룰렛 기록 */}
                {logs.length > 0 ? (
                  <details className="mt-4 rounded-2xl bg-canvas px-4 py-3">
                    <summary className="cursor-pointer text-[16px] font-bold text-body">
                      룰렛 기록 보기 ({logs.length}회)
                    </summary>
                    <ul className="mt-2 space-y-2">
                      {logs.map((log) => (
                        <li
                          key={log.id}
                          className="rounded-xl border border-line bg-white px-3 py-2 text-base font-semibold text-body"
                        >
                          <p className="font-extrabold text-ink">
                            {log.round}회차 · 당첨 {memberName(log.winner_id)}
                          </p>
                          <p>
                            시드 <span className="font-mono">{log.seed}</span> · 지원자{" "}
                            {log.applicants_json.length}명
                          </p>
                          <p>
                            관리자 {memberName(log.drawn_by)} · {formatDateTime(log.drawn_at)}
                          </p>
                          {log.excluded_user_ids_json.length > 0 ? (
                            <p>
                              제외: {log.excluded_user_ids_json.map((id) => memberName(id)).join(", ")}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      {/* 지원 확인 모달 */}
      <Modal
        open={Boolean(applyItem)}
        onClose={() => setApplyItemId(null)}
        title="정말 지원할까요?"
      >
        {applyItem ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-canvas px-4 py-3">
              <p className="text-xl font-extrabold text-ink">{applyItem.name}</p>
              <p className="text-[16px] font-semibold text-body">
                판매가 {formatAdena(applyItem.sale_price)} · 지원자 {applicantCount(applyItem.id)}명
              </p>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-4">
              <AlertTriangle size={28} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="text-xl font-extrabold leading-snug text-amber-900">
                5점이 바로 빠집니다.
                <br />
                안 되거나 취소해도 돌려받지 못해요.
              </p>
            </div>
            <p className="text-[17px] font-bold text-body">
              지금 {currentUser.points}점 → 지원 후 {currentUser.points - 5}점
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setApplyItemId(null)} className="btn-secondary">
                취소
              </button>
              <button type="button" onClick={handleConfirmApply} className="btn-primary">
                지원하기 · 5점 차감
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* 포기 처리 확인 모달 */}
      <Modal
        open={Boolean(forfeitItem)}
        onClose={() => setForfeitItemId(null)}
        title="포기 처리하고 다시 뽑을까요?"
      >
        {forfeitItem ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-canvas px-4 py-3">
              <p className="text-xl font-extrabold text-ink">{forfeitItem.name}</p>
              <p className="text-[16px] font-semibold text-body">
                현재 당첨자: {forfeitItem.winner_id ? memberName(forfeitItem.winner_id) : "-"}
              </p>
            </div>
            <p className="text-lg font-bold leading-snug text-body">
              포기한 당첨자는 이번 재추첨에서 빠지고, 기존 지원자{" "}
              {getDrawPool(forfeitItem.id).length}명 중에서 다시 룰렛을 돌려요.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setForfeitItemId(null)} className="btn-secondary">
                취소
              </button>
              <button type="button" onClick={handleConfirmForfeit} className="btn-amber">
                포기 처리하고 재추첨
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* 룰렛 모달 */}
      {rouletteItem ? (
        <RouletteModal
          item={rouletteItem}
          onClose={() => setRouletteItemId(null)}
          onFinished={(message) => setBanner({ tone: "green", text: message })}
        />
      ) : null}
    </div>
  );
}
