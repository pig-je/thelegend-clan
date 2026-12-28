"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Copy, HandCoins, Save, Wallet } from "lucide-react";
import { useClan } from "@/components/ClanProvider";
import { RoleToggle } from "@/components/RoleToggle";
import { Alert, Badge, Card, InfoLine, PageTitle, type Tone } from "@/components/ui";
import { formatDate, formatDateTime, getWeekKey, getWeekRange } from "@/lib/date";
import { EVENT_TYPE_LABEL } from "@/lib/labels";
import { calculateSettlement, formatAdena } from "@/lib/settlement";
import type { ClanItem } from "@/lib/types";

export default function SettlementPage() {
  const {
    state,
    currentUser,
    isAdminView,
    setDefaultFeeRate,
    setItemFeeRate,
    toggleDeposit,
    confirmSettlement,
    markPayoutPaid,
    memberName,
    getMember,
  } = useClan();

  const [banner, setBanner] = useState<{ tone: Tone; text: string } | null>(null);
  const [feeInput, setFeeInput] = useState<string>(() => String(state.defaultFeeRate));
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyDistText = (key: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
  };

  const nowMs = useMemo(() => Date.now(), []);
  const thisWeek = useMemo(() => getWeekKey(nowMs), [nowMs]);
  const range = useMemo(() => getWeekRange(nowMs), [nowMs]);

  const settlementById = useMemo(
    () => new Map(state.settlements.map((s) => [s.id, s])),
    [state.settlements]
  );

  const weekSettlements = useMemo(
    () =>
      state.settlements
        .filter((s) => s.week_key === thisWeek)
        .sort((a, b) => new Date(b.settled_at).getTime() - new Date(a.settled_at).getTime()),
    [state.settlements, thisWeek]
  );

  const pendingItems = useMemo(
    () =>
      state.items.filter(
        (i) => i.sold_at !== null && i.status !== "settled" && !state.settlements.some((s) => s.item_id === i.id)
      ),
    [state.items, state.settlements]
  );

  // 내 이번 주 분배금
  const myPayouts = useMemo(() => {
    return state.payouts
      .filter((p) => p.user_id === currentUser.id && settlementById.get(p.settlement_id)?.week_key === thisWeek)
      .sort((a, b) => {
        const sa = settlementById.get(a.settlement_id);
        const sb = settlementById.get(b.settlement_id);
        return new Date(sb?.settled_at ?? 0).getTime() - new Date(sa?.settled_at ?? 0).getTime();
      });
  }, [state.payouts, currentUser.id, settlementById, thisWeek]);

  const myPending = myPayouts.filter((p) => !p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  const myPaid = myPayouts.filter((p) => p.is_paid).reduce((sum, p) => sum + p.amount, 0);
  const myTotal = myPending + myPaid;

  // 관리자: 혈원별 이번 주 합계
  const memberSummaries = useMemo(() => {
    const map = new Map<string, { total: number; pending: number; paid: number }>();
    state.payouts.forEach((p) => {
      if (settlementById.get(p.settlement_id)?.week_key !== thisWeek) return;
      const cur = map.get(p.user_id) ?? { total: 0, pending: 0, paid: 0 };
      cur.total += p.amount;
      if (p.is_paid) cur.paid += p.amount;
      else cur.pending += p.amount;
      map.set(p.user_id, cur);
    });
    return Array.from(map.entries())
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.total - a.total);
  }, [state.payouts, settlementById, thisWeek]);

  const participantsOf = (item: ClanItem): string[] =>
    Array.from(
      new Set(state.attendance.filter((a) => a.event_id === item.source_event_id).map((a) => a.user_id))
    );

  const eventLabel = (eventId: string): string => {
    const ev = state.events.find((e) => e.id === eventId);
    return ev ? `${EVENT_TYPE_LABEL[ev.type]} · ${ev.title}` : "출처 없음";
  };

  const handleSaveDefaultFee = () => {
    const n = Number(feeInput);
    const result = setDefaultFeeRate(n);
    setBanner({ tone: result.ok ? "green" : "red", text: result.ok ? `✅ ${result.message}` : result.message });
  };

  const handleToggleDeposit = (item: ClanItem) => {
    toggleDeposit(item.id);
    setBanner({
      tone: "blue",
      text: item.deposited_at
        ? `"${item.name}" 입금 확인을 되돌렸어요.`
        : `"${item.name}" 당첨자 입금 확인을 완료로 표시했어요.`,
    });
  };

  const handleConfirm = (item: ClanItem) => {
    const result = confirmSettlement(item.id);
    setBanner({ tone: result.ok ? "green" : "red", text: result.ok ? `✅ ${result.message}` : result.message });
  };

  const handlePay = (payoutId: string, userName: string) => {
    markPayoutPaid(payoutId);
    setBanner({ tone: "green", text: `✅ ${userName}님 지급 완료로 표시했어요.` });
  };

  return (
    <div className="space-y-5">
      <PageTitle title="정산" subtitle="보스탐에서 나온 아이템 판매금을 참석자끼리 똑같이 나눠요." />

      <RoleToggle size="large" className="w-full" />

      <p className="text-center text-[17px] font-bold text-body">
        이번 주 · {formatDate(range.startMs)} ~ {formatDate(range.endMs - 1)}
      </p>

      {banner ? (
        <Alert tone={banner.tone} className="text-xl">
          {banner.text}
        </Alert>
      ) : null}

      {!isAdminView ? (
        /* ────────────────── 혈원 보기 ────────────────── */
        <div className="space-y-4">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[17px] font-bold text-body">이번 주 내 분배금 합계</p>
                <p className="mt-1 text-[34px] font-extrabold leading-tight text-ink sm:text-4xl">
                  {myTotal.toLocaleString("ko-KR")}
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
          </Card>

          {myPayouts.length === 0 ? (
            <Alert tone="slate">이번 주에는 내 분배금 내역이 아직 없어요.</Alert>
          ) : (
            myPayouts.map((p) => {
              const s = settlementById.get(p.settlement_id);
              if (!s) return null;
              return (
                <Card key={p.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-2xl font-extrabold leading-snug text-ink">{s.item_name}</h3>
                    {p.is_paid ? (
                      <Badge tone="green">✅ 지급 완료</Badge>
                    ) : (
                      <Badge tone="amber">지급 대기</Badge>
                    )}
                  </div>
                  <div className="mt-2">
                    <InfoLine label="습득일">{formatDate(s.acquired_at)}</InfoLine>
                    <InfoLine label="판매일">{formatDate(s.sold_at)}</InfoLine>
                    <InfoLine label="판매가">{formatAdena(s.sale_price)}</InfoLine>
                    <InfoLine label="공제율 · 공제액">
                      {s.fee_rate}% · {formatAdena(s.fee_amount)}
                    </InfoLine>
                    <InfoLine label="분배 인원">{s.participant_count}명</InfoLine>
                  </div>
                  <div className="mt-3 rounded-2xl bg-tint px-4 py-4">
                    <p className="text-[16px] font-bold text-blue-700">내 분배금</p>
                    <p className="mt-0.5 text-[28px] font-extrabold leading-tight text-brand">
                      {formatAdena(p.amount)}
                    </p>
                    {p.is_paid && p.paid_at ? (
                      <p className="mt-1 text-base font-semibold text-blue-700">
                        지급일 {formatDateTime(p.paid_at)}
                      </p>
                    ) : null}
                  </div>
                </Card>
              );
            })
          )}

          <p className="rounded-2xl bg-white px-4 py-3 text-center text-[16px] font-semibold text-muted">
            내 분배금만 보여요. 다른 혈원의 분배금은 관리자만 볼 수 있어요.
          </p>
        </div>
      ) : (
        /* ────────────────── 관리자 보기 ────────────────── */
        <div className="space-y-5">
          {/* 기본 공제율 설정 */}
          <Card>
            <h2 className="text-xl font-extrabold text-ink">기본 공제율</h2>
            <p className="mt-1 text-[16px] font-semibold text-body">
              모든 아이템에 기본으로 쓰는 공제율이에요. 아이템마다 따로 정할 수도 있어요.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="flex flex-1 items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  inputMode="decimal"
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  aria-label="기본 공제율"
                  className="field"
                />
                <span className="text-xl font-extrabold text-ink">%</span>
              </div>
              <button
                type="button"
                onClick={handleSaveDefaultFee}
                className="btn-primary sm:w-44"
              >
                <Save size={22} /> 저장
              </button>
            </div>
          </Card>

          {/* 정산 대기 아이템 */}
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-ink">정산 대기 아이템</h2>
            {pendingItems.length === 0 ? (
              <Alert tone="slate">판매가 끝나고 정산을 기다리는 아이템이 없어요.</Alert>
            ) : (
              pendingItems.map((item) => {
                const participantIds = participantsOf(item);
                const effectiveRate = item.fee_rate ?? state.defaultFeeRate;
                const calc = calculateSettlement(item.sale_price, effectiveRate, participantIds.length);
                return (
                  <Card key={item.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="amber">판매 완료 · 정산 대기</Badge>
                    </div>
                    <h3 className="mt-2 text-2xl font-extrabold leading-snug text-ink">{item.name}</h3>

                    <div className="mt-2">
                      <InfoLine label="습득 일시">{formatDateTime(item.acquired_at)}</InfoLine>
                      <InfoLine label="판매일">{item.sold_at ? formatDate(item.sold_at) : "-"}</InfoLine>
                      <InfoLine label="판매가">{formatAdena(item.sale_price)}</InfoLine>
                      <InfoLine label="보스 이름">{eventLabel(item.source_event_id)}</InfoLine>
                      <InfoLine label="당첨자(입금자)">
                        {item.winner_id ? memberName(item.winner_id) : "-"}
                      </InfoLine>
                    </div>

                    {/* 입금 확인 */}
                    <div className="mt-3">
                      {item.deposited_at ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3">
                          <span className="flex items-center gap-2 text-lg font-extrabold text-emerald-800">
                            <CheckCircle2 size={24} /> 입금 확인 완료
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleDeposit(item)}
                            className="min-h-[48px] rounded-xl px-4 text-base font-bold text-emerald-800 underline"
                          >
                            되돌리기
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleDeposit(item)}
                          className="btn-secondary min-h-[56px] border-emerald-300 text-emerald-800"
                        >
                          <HandCoins size={24} /> 당첨자 입금 확인 완료로 표시
                        </button>
                      )}
                    </div>

                    {/* 아이템별 공제율 */}
                    <ItemFeeEditor
                      key={item.id}
                      itemId={item.id}
                      override={item.fee_rate}
                      defaultRate={state.defaultFeeRate}
                      onChangeOverride={setItemFeeRate}
                    />

                    {/* 미리보기 계산 */}
                    <div className="mt-3 rounded-2xl bg-canvas px-4 py-2">
                      <InfoLine label="공제율">{calc.feeRate}%</InfoLine>
                      <InfoLine label="공제액">{formatAdena(calc.feeAmount)}</InfoLine>
                      <InfoLine label="분배 대상액">{formatAdena(calc.distributable)}</InfoLine>
                      <InfoLine label="참석 인원">{calc.participantCount}명</InfoLine>
                      <InfoLine label="1인당 배당금">
                        <span className="text-xl text-brand">{formatAdena(calc.perPerson)}</span>
                      </InfoLine>
                      <InfoLine label="자투리 (혈맹비)">{formatAdena(calc.remainder)}</InfoLine>
                    </div>
                    <div className="mt-3 space-y-2 rounded-2xl border-2 border-blue-200 bg-tint px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[16px] font-extrabold text-blue-900">
                          디코 출석 혈원 · ID · 1인당 분배금 ({participantIds.length}명)
                        </p>
                        {participantIds.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              copyDistText(
                                `pending-${item.id}`,
                                [
                                  `[${item.name}] 분배 명단`,
                                  `습득: ${formatDateTime(item.acquired_at)}`,
                                  `보스: ${eventLabel(item.source_event_id)}`,
                                  `판매가: ${formatAdena(item.sale_price)} (공제 ${calc.feeRate}%)`,
                                  ...participantIds.map((uid) => {
                                    const m = getMember(uid);
                                    return `${memberName(uid)} (ID: ${m?.login_id ?? uid.slice(0, 8)}) · ${formatAdena(calc.perPerson)}`;
                                  }),
                                ].join("\n")
                              )
                            }
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-brand bg-white px-3.5 text-base font-extrabold text-brand hover:bg-blue-50"
                          >
                            <Copy size={18} />
                            {copiedId === `pending-${item.id}` ? "복사됨!" : "명단 복사"}
                          </button>
                        ) : null}
                      </div>
                      {participantIds.length === 0 ? (
                        <p className="text-[16px] font-semibold text-body">출석 기록 없음</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {participantIds.map((uid) => {
                            const m = getMember(uid);
                            return (
                              <li
                                key={uid}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-[16px] font-bold text-ink"
                              >
                                <span>
                                  {memberName(uid)}{" "}
                                  <span className="font-mono text-[15px] font-semibold text-muted">
                                    (ID: {m?.login_id ?? uid.slice(0, 8)})
                                  </span>
                                </span>
                                <span className="font-extrabold text-brand">
                                  {formatAdena(calc.perPerson)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleConfirm(item)}
                      disabled={!item.deposited_at || participantIds.length === 0}
                      className="btn-primary mt-4 min-h-[58px] text-xl"
                    >
                      <CheckCircle2 size={24} /> 정산 확정
                    </button>
                    {!item.deposited_at ? (
                      <p className="mt-2 text-center text-base font-bold text-amber-700">
                        입금 확인을 먼저 눌러야 정산을 확정할 수 있어요.
                      </p>
                    ) : null}
                    <p className="mt-2 text-center text-base font-semibold text-muted">
                      확정하면 지금 공제율·금액이 그대로 고정돼요.
                    </p>
                  </Card>
                );
              })
            )}
          </div>

          {/* 혈원별 이번 주 합계 */}
          <div className="space-y-3">
            <h2 className="text-xl font-extrabold text-ink">혈원별 이번 주 분배금</h2>
            {memberSummaries.length === 0 ? (
              <Alert tone="slate">이번 주 확정된 분배금이 아직 없어요.</Alert>
            ) : (
              memberSummaries.map((row) => (
                <Card key={row.userId} className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xl font-extrabold text-ink">{memberName(row.userId)}</p>
                    <p className="text-xl font-extrabold text-brand">{formatAdena(row.total)}</p>
                  </div>
                  <p className="mt-1 text-[16px] font-semibold text-body">
                    지급 대기 {formatAdena(row.pending)}
                  </p>
                  <p className="text-[16px] font-semibold text-body">
                    지급 완료 {formatAdena(row.paid)}
                  </p>
                </Card>
              ))
            )}
          </div>

          {/* 이번 주 정산 내역 + 지급 완료 체크 */}
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold text-ink">이번 주 정산 내역</h2>
            {weekSettlements.length === 0 ? (
              <Alert tone="slate">이번 주에 확정된 정산이 없어요.</Alert>
            ) : (
              weekSettlements.map((s) => {
                const rows = state.payouts
                  .filter((p) => p.settlement_id === s.id)
                  .sort((a, b) => a.amount - b.amount || memberName(a.user_id).localeCompare(memberName(b.user_id)));
                return (
                  <Card key={s.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-2xl font-extrabold leading-snug text-ink">{s.item_name}</h3>
                      <Badge tone="green">정산 완료</Badge>
                    </div>
                    <div className="mt-2">
                      <InfoLine label="습득 일시">{formatDateTime(s.acquired_at)}</InfoLine>
                      <InfoLine label="판매일">{formatDate(s.sold_at)}</InfoLine>
                      <InfoLine label="보스 이름">
                        {(() => {
                          const srcItem = state.items.find((it) => it.id === s.item_id);
                          return srcItem ? eventLabel(srcItem.source_event_id) : "출처 없음";
                        })()}
                      </InfoLine>
                      <InfoLine label="판매가">{formatAdena(s.sale_price)}</InfoLine>
                      <InfoLine label="공제율 · 공제액">
                        {s.fee_rate}% · {formatAdena(s.fee_amount)}
                      </InfoLine>
                      <InfoLine label="분배 인원">{s.participant_count}명</InfoLine>
                      <InfoLine label="1인당 배당금">{formatAdena(s.per_person)}</InfoLine>
                      <InfoLine label="자투리 (혈맹비)">{formatAdena(s.remainder)}</InfoLine>
                    </div>
                    <p className="mt-2 text-base font-semibold text-muted">
                      확정 {formatDateTime(s.settled_at)} · {memberName(s.settled_by)}
                    </p>

                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const srcItem = state.items.find((it) => it.id === s.item_id);
                          copyDistText(
                            `settled-${s.id}`,
                            [
                              `[${s.item_name}] 정산 명단`,
                              `습득: ${formatDateTime(s.acquired_at)}`,
                              `보스: ${srcItem ? eventLabel(srcItem.source_event_id) : "출처 없음"}`,
                              `판매가: ${formatAdena(s.sale_price)} (공제 ${s.fee_rate}%)`,
                              ...rows.map((p) => {
                                const m = getMember(p.user_id);
                                return `${memberName(p.user_id)} (ID: ${m?.login_id ?? p.user_id.slice(0, 8)}) · ${formatAdena(p.amount)}${p.is_paid ? " [지급완료]" : ""}`;
                              }),
                            ].join("\n")
                          );
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-brand bg-white px-3.5 text-base font-extrabold text-brand hover:bg-tint"
                      >
                        <Copy size={18} />
                        {copiedId === `settled-${s.id}` ? "복사됨!" : "분배 명단 복사"}
                      </button>
                    </div>

                    <ul className="mt-3 space-y-2">
                      {rows.map((p) => {
                        const m = getMember(p.user_id);
                        return (
                          <li
                            key={p.id}
                            className="flex flex-col gap-2 rounded-2xl border-2 border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-lg font-extrabold text-ink">
                                {memberName(p.user_id)}{" "}
                                <span className="font-mono text-[15px] font-semibold text-muted">
                                  (ID: {m?.login_id ?? p.user_id.slice(0, 8)})
                                </span>
                              </p>
                              <p className="text-[16px] font-bold text-brand">{formatAdena(p.amount)}</p>
                            </div>
                            {p.is_paid ? (
                              <Badge tone="green" className="self-start sm:self-center">
                                ✅ 지급 완료{p.paid_at ? ` · ${formatDateTime(p.paid_at)}` : ""}
                              </Badge>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handlePay(p.id, memberName(p.user_id))}
                                className="btn-primary min-h-[52px] w-full px-5 text-lg sm:w-auto"
                              >
                                <CheckCircle2 size={22} /> 지급 완료
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ItemFeeEditor({
  itemId,
  override,
  defaultRate,
  onChangeOverride,
}: {
  itemId: string;
  override: number | null;
  defaultRate: number;
  onChangeOverride: (itemId: string, rate: number | null) => void;
}) {
  const [text, setText] = useState<string>(() => String(override ?? defaultRate));

  const handleChange = (value: string) => {
    setText(value);
    if (value === "") return;
    const n = Number(value);
    if (Number.isFinite(n) && n >= 0 && n <= 100) {
      onChangeOverride(itemId, n);
    }
  };

  const handleUseDefault = () => {
    onChangeOverride(itemId, null);
    setText(String(defaultRate));
  };

  return (
    <div className="mt-3">
      <label className="mb-1.5 block text-[16px] font-bold text-body" htmlFor={`fee-${itemId}`}>
        이 아이템 공제율 (%)
      </label>
      <div className="flex items-center gap-2">
        <input
          id={`fee-${itemId}`}
          type="number"
          min={0}
          max={100}
          step={1}
          inputMode="decimal"
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          className="field max-w-[160px]"
        />
        <span className="text-xl font-extrabold text-ink">%</span>
        {override !== null ? (
          <button
            type="button"
            onClick={handleUseDefault}
            className="btn-ghost ml-auto"
          >
            기본값({defaultRate}%)으로
          </button>
        ) : (
          <span className="ml-auto text-base font-semibold text-muted">기본 공제율 적용 중</span>
        )}
      </div>
    </div>
  );
}
