"use client";

import { useEffect, useRef, useState } from "react";
import { playBoom, playFanfare, playTick } from "./audio";
import { mulberry32 } from "./random";
import type { DrawStageProps } from "./types";

type BannerState = "hopping" | "eliminated" | "showdown" | "winner";

function buildEliminationOrder(seed: string, count: number, winnerIndex: number): number[] {
  const rand = mulberry32(`survival:${seed}`);
  const others: number[] = [];
  for (let i = 0; i < count; i += 1) {
    if (i !== winnerIndex) others.push(i);
  }
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = others[i];
    others[i] = others[j];
    others[j] = tmp;
  }
  // 마지막 원소가 최후의 2인 대결에서 떨어지는 준우승자
  return others;
}

/**
 * 💣 서바이벌 탈락전 모드 (~6~8초, 인원수에 따라)
 * 폭탄이 생존자 사이를 옮겨 다니며 한 명씩 탈락, 마지막 1인이 시드가 정한 당첨자!
 */
export function SurvivalStage({
  pool,
  memberName,
  seed,
  winnerIndex,
  done,
  getAudio,
  onComplete,
}: DrawStageProps) {
  const count = pool.length;

  const [eliminated, setEliminated] = useState<number[]>([]);
  const [bombIdx, setBombIdx] = useState<number | null>(null);
  const [shakingIdx, setShakingIdx] = useState<number | null>(null);
  const [lastVictim, setLastVictim] = useState<number | null>(null);
  const [banner, setBanner] = useState<BannerState>("hopping");

  const getAudioRef = useRef(getAudio);
  getAudioRef.current = getAudio;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (count === 0 || done) return;

    let cancelled = false;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
    };
    const ctxNow = () => getAudioRef.current();

    setEliminated([]);
    setBombIdx(null);
    setShakingIdx(null);
    setLastVictim(null);
    setBanner("hopping");

    if (count === 1) {
      setBanner("winner");
      later(() => {
        const ctx = ctxNow();
        if (ctx) playFanfare(ctx);
        onCompleteRef.current(seed);
      }, 900);
      return () => {
        cancelled = true;
        timers.forEach((id) => window.clearTimeout(id));
      };
    }

    const rand = mulberry32(`survival-hops:${seed}`);
    const order = buildEliminationOrder(seed, count, winnerIndex);
    const runnerUp = order[order.length - 1];
    const elimRounds = count - 2;
    const showdownMs = 1800;
    const revealMs = 700;
    const budget = Math.min(8000, Math.max(5500, count * 780 + 1500));
    const perRound =
      elimRounds > 0
        ? Math.min(1300, Math.max(320, (budget - showdownMs - revealMs) / elimRounds))
        : 0;

    const living: number[] = pool.map((_, i) => i);
    let roundIdx = 0;

    const runShowdown = () => {
      setBanner("showdown");
      setShakingIdx(null);
      const pair = [winnerIndex, runnerUp];
      const start = performance.now();
      let last: number | null = null;

      const hopFast = () => {
        const elapsed = performance.now() - start;
        const frac = Math.min(1, elapsed / showdownMs);
        if (frac < 0.9) {
          const next = last === pair[0] ? pair[1] : pair[0];
          last = next;
          setBombIdx(next);
          const ctx = ctxNow();
          if (ctx) playTick(ctx, 0.6 + frac * 0.4);
          const interval = Math.max(55, 250 - frac * 190);
          later(hopFast, interval);
        } else {
          setBombIdx(runnerUp);
          const c = ctxNow();
          if (c) playTick(c, 1);
          later(() => {
            setBombIdx(null);
            setShakingIdx(runnerUp);
            setLastVictim(runnerUp);
            setBanner("eliminated");
            setEliminated((prev) => (prev.includes(runnerUp) ? prev : [...prev, runnerUp]));
            const c2 = ctxNow();
            if (c2) playBoom(c2);
            later(() => {
              setBanner("winner");
              const c3 = ctxNow();
              if (c3) playFanfare(c3);
              onCompleteRef.current(seed);
            }, 600);
          }, 160);
        }
      };
      hopFast();
    };

    const runRound = () => {
      if (roundIdx >= elimRounds) {
        runShowdown();
        return;
      }
      const victim = order[roundIdx];
      const currentLiving = [...living];
      const roundStart = performance.now();
      let lastBomb: number | null = null;

      setBanner("hopping");
      setShakingIdx(null);
      setLastVictim(null);

      const hop = () => {
        const elapsed = performance.now() - roundStart;
        const frac = Math.min(1, elapsed / perRound);
        if (frac < 0.84) {
          let next = -1;
          const candidates = currentLiving.filter((idx) => idx !== lastBomb);
          const poolForHop = candidates.length > 0 ? candidates : currentLiving;
          if (frac > 0.55 && rand() < 0.45) next = victim;
          if (next === -1) next = poolForHop[Math.floor(rand() * poolForHop.length)];
          lastBomb = next;
          setBombIdx(next);
          const ctx = ctxNow();
          if (ctx) {
            playTick(
              ctx,
              0.3 + (roundIdx / Math.max(1, elimRounds)) * 0.35 + frac * 0.25
            );
          }
          const interval = Math.max(60, 200 - frac * 130);
          later(hop, interval);
        } else {
          lastBomb = victim;
          setBombIdx(victim);
          const ctx = ctxNow();
          if (ctx) playTick(ctx, 0.95);
          later(() => {
            setBombIdx(null);
            setShakingIdx(victim);
            setLastVictim(victim);
            setBanner("eliminated");
            setEliminated((prev) => (prev.includes(victim) ? prev : [...prev, victim]));
            const pos = living.indexOf(victim);
            if (pos >= 0) living.splice(pos, 1);
            const c2 = ctxNow();
            if (c2) playBoom(c2);
            later(() => {
              roundIdx += 1;
              runRound();
            }, 380);
          }, 130);
        }
      };
      hop();
    };

    runRound();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [count, done, pool, seed, winnerIndex]);

  const remainingCount = count - eliminated.length;
  const winnerShown = (banner === "winner" || done) && remainingCount === 1;
  const isShowdown = banner === "showdown";
  const victimApp = lastVictim !== null ? pool[lastVictim] : undefined;
  const winnerApp = pool[winnerIndex];

  let smallLabel: string;
  let bigLabel: string;
  if (winnerShown) {
    smallLabel = "🏆 최후의 1인 당첨!!";
    bigLabel = winnerApp ? memberName(winnerApp.user_id) : "-";
  } else if (isShowdown) {
    smallLabel = "⚡ 최후의 2인 대결!!";
    bigLabel = "두근두근... 폭탄은 누구에게?";
  } else if (banner === "eliminated" && victimApp) {
    smallLabel = "💥 폭탄 터짐!!";
    bigLabel = `${memberName(victimApp.user_id)} 탈락!`;
  } else {
    smallLabel = `💣 남은 인원 ${remainingCount}명`;
    bigLabel = "탈락자를 지목 중!";
  }

  return (
    <div className="space-y-4">
      {/* 배너 */}
      <div
        className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${
          winnerShown
            ? "border-emerald-400 bg-emerald-50"
            : isShowdown || banner === "eliminated"
              ? "animate-pulse border-red-400 bg-red-50"
              : "border-brand bg-tint"
        }`}
      >
        <p className="text-[16px] font-extrabold text-muted">{smallLabel}</p>
        <p
          className={`mt-0.5 text-[26px] font-extrabold leading-tight ${
            winnerShown
              ? "text-emerald-900"
              : isShowdown || banner === "eliminated"
                ? "text-red-700"
                : "text-ink"
          }`}
        >
          {bigLabel}
        </p>
      </div>

      {/* 지원자 카드 그리드 */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {pool.map((app, i) => {
          const isOut = eliminated.includes(i);
          const isBomb = bombIdx === i && !isOut;
          const isJustEliminated = isOut && shakingIdx === i;
          const isWinner = isOut ? false : winnerShown && remainingCount === 1 && i === winnerIndex;
          const isFinalist = isShowdown && !isOut;

          return (
            <div
              key={app.id}
              className={`relative flex min-h-[84px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2 text-center transition-colors ${
                isWinner
                  ? "animate-winner-pop border-emerald-400 bg-emerald-50 ring-4 ring-emerald-200"
                  : isJustEliminated
                    ? "animate-bomb-shake border-red-300 bg-red-50"
                    : isOut
                      ? "border-slate-200 bg-slate-100"
                      : isBomb
                        ? "animate-bomb-pulse border-red-500 bg-red-50 ring-4 ring-red-200"
                        : isFinalist
                          ? "border-amber-400 bg-amber-50 ring-2 ring-amber-200"
                          : "border-line bg-white"
              }`}
            >
              {isBomb ? (
                <span aria-hidden className="absolute -top-3 right-1 text-[26px] leading-none">
                  💣
                </span>
              ) : null}
              <span
                className={`break-all text-[18px] font-extrabold leading-tight ${
                  isWinner
                    ? "text-emerald-900"
                    : isOut
                      ? "text-slate-400 line-through"
                      : "text-ink"
                }`}
              >
                {memberName(app.user_id)}
              </span>
              {isWinner ? (
                <span className="mt-1 text-[16px] font-extrabold leading-tight text-emerald-700">
                  🏆 최후의 1인!
                </span>
              ) : isOut ? (
                <span className="mt-1 text-[16px] font-extrabold leading-tight text-red-600">
                  💥 탈락
                </span>
              ) : isBomb ? (
                <span className="mt-1 text-[16px] font-extrabold leading-tight text-red-600">
                  지목!
                </span>
              ) : isFinalist ? (
                <span className="mt-1 text-[16px] font-extrabold leading-tight text-amber-700">
                  최후의 2인!
                </span>
              ) : (
                <span className="mt-1 text-[16px] font-bold leading-tight text-muted">
                  생존
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
