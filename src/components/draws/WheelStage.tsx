"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Trophy } from "lucide-react";
import { Badge } from "../ui";
import { wheelColor } from "@/lib/roulette";
import { playFanfare, playTick } from "./audio";
import type { DrawStageProps } from "./types";

type Stage = "fast" | "slow" | "suspense";

const TOTAL_DURATION_MS = 6800;

/**
 * 3단계 물리 감속 곡선 (0~1 -> 0~1)
 * 초반 초고속 -> 중반 감속 -> 막판 아슬아슬 기어가는 서스펜스 구간
 */
function easeSuspense(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  // 5제곱 easeOut + 미세한 끝자락 연장
  const inv = 1 - t;
  return 1 - inv * inv * inv * inv * inv;
}

/**
 * 🎡 돌림판 모드 — 기존 6.8초 서스펜스 룰렛 연출 그대로.
 */
export function WheelStage({
  pool,
  memberName,
  seed,
  winnerIndex,
  done,
  getAudio,
  onComplete,
}: DrawStageProps) {
  const count = pool.length;
  const seg = count > 0 ? 360 / count : 360;

  const [stage, setStage] = useState<Stage>("fast");
  const [rotation, setRotation] = useState(0);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [tickBump, setTickBump] = useState(false);

  const rafRef = useRef<number | null>(null);
  const lastSegmentRef = useRef<number>(-1);
  const bumpTimerRef = useRef<number | null>(null);
  const getAudioRef = useRef(getAudio);
  getAudioRef.current = getAudio;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (done || count === 0) return;

    // 당첨 칸의 경계에 아주 가깝게(아슬아슬한 긴장감!) 떨어지도록 -28%~+28% 미세 오프셋
    const seedByte = parseInt(seed.slice(6, 8), 16) || 128;
    const edgeSign = seedByte % 2 === 0 ? 1 : -1;
    const nearEdgeRatio = count > 1 ? edgeSign * (0.28 + (seedByte % 15) / 100) : 0;
    const jitter = nearEdgeRatio * seg;
    const center = winnerIndex * seg + seg / 2 + jitter;

    // 9바퀴~11바퀴 회전으로 묵직한 속도감!
    const extraTurns = 9 + (seedByte % 3);
    const target = 360 * extraTurns + (360 - center);

    lastSegmentRef.current = -1;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / TOTAL_DURATION_MS);
      const progress = easeSuspense(t);
      const currentDeg = target * progress;
      setRotation(currentDeg);

      if (t < 0.38) setStage("fast");
      else if (t < 0.72) setStage("slow");
      else setStage("suspense");

      // 현재 12시 포인터 아래에 있는 칸 계산
      const normalized = (360 - (currentDeg % 360) + 360) % 360;
      const segIdx = Math.floor(normalized / seg) % count;
      const totalPassed = Math.floor((currentDeg + 0.001) / seg);

      if (totalPassed !== lastSegmentRef.current) {
        lastSegmentRef.current = totalPassed;
        setActiveIdx(segIdx);
        setTickBump(true);
        if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
        bumpTimerRef.current = window.setTimeout(() => setTickBump(false), 75);
        const ctx = getAudioRef.current();
        if (ctx) playTick(ctx, t);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setActiveIdx(winnerIndex);
        const ctx = getAudioRef.current();
        if (ctx) playFanfare(ctx);
        onCompleteRef.current(seed);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (bumpTimerRef.current !== null) {
        window.clearTimeout(bumpTimerRef.current);
        bumpTimerRef.current = null;
      }
    };
  }, [done, count, seg, seed, winnerIndex]);

  const stops = pool
    .map((_, i) => {
      const start = (i / count) * 360;
      const end = ((i + 1) / count) * 360;
      return `${wheelColor(i)} ${start}deg ${end}deg`;
    })
    .join(", ");
  const wheelBackground = count === 1 ? wheelColor(0) : `conic-gradient(${stops})`;

  const activeCandidate = pool[activeIdx];

  return (
    <div className="space-y-4">
      {/* 실시간 가리키는 후보 대형 창 */}
      <div
        className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${
          done
            ? "border-emerald-400 bg-emerald-50"
            : stage === "suspense"
              ? "animate-pulse border-red-400 bg-red-50"
              : "border-brand bg-tint"
        }`}
      >
        <p className="text-[15px] font-extrabold text-muted">
          {done
            ? "🏆 최종 당첨!!"
            : stage === "suspense"
              ? "🔥 아슬아슬!! 멈추기 직전!!"
              : stage === "slow"
                ? "두근두근... 감속 중!"
                : "초고속 회전 중!!"}
        </p>
        <p
          className={`mt-0.5 text-[28px] font-extrabold leading-tight ${
            done ? "text-emerald-900" : stage === "suspense" ? "text-red-700" : "text-ink"
          }`}
        >
          {activeCandidate ? memberName(activeCandidate.user_id) : "-"}
        </p>
      </div>

      {/* 룰렛 바퀴 + 틱틱 화살표 + 이름 라벨 */}
      <div className="flex flex-col items-center">
        <div
          className={`relative mt-2 h-[296px] w-[296px] rounded-full p-2 transition-shadow sm:h-[320px] sm:w-[320px] ${
            !done && stage === "suspense"
              ? "ring-4 ring-red-400/70 shadow-2xl"
              : done
                ? "ring-4 ring-emerald-400/80 shadow-2xl"
                : "shadow-xl"
          }`}
        >
          {/* 바늘 (칸 넘을 때마다 틱!) */}
          <div
            aria-hidden
            className="absolute left-1/2 top-[-10px] z-30 h-0 w-0 -translate-x-1/2 border-l-[16px] border-r-[16px] border-t-[30px] border-l-transparent border-r-transparent border-t-red-600 drop-shadow-md transition-transform duration-75"
            style={{
              transform: `translateX(-50%) rotate(${tickBump ? -18 : 0}deg)`,
              transformOrigin: "top center",
            }}
          />

          {/* 테두리 못/LED 느낌 도트 */}
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              aria-hidden
              className={`pointer-events-none absolute left-1/2 top-1/2 z-20 h-2.5 w-2.5 rounded-full ${
                !done && (i + (activeIdx % 2)) % 2 === 0
                  ? "bg-amber-300 shadow-[0_0_8px_#fbbf24]"
                  : "bg-white/90"
              }`}
              style={{
                transform: `translate(-50%, -50%) rotate(${i * 30}deg) translateY(-142px)`,
              }}
            />
          ))}

          {/* 회전 본체 */}
          <div
            className="relative h-full w-full overflow-hidden rounded-full border-[6px] border-slate-900/80 shadow-inner"
            style={{
              background: wheelBackground,
              transform: `rotate(${rotation}deg)`,
              willChange: "transform",
            }}
          >
            {/* 바퀴 안 혈원 이름 라벨 */}
            {pool.map((app, i) => {
              const angle = i * seg + seg / 2;
              const label = memberName(app.user_id);
              const shortLabel = label.length > 5 ? `${label.slice(0, 5)}…` : label;
              return (
                <div
                  key={app.id}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 flex items-start justify-center"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span
                    className="mt-5 max-w-[90px] truncate rounded-full bg-slate-900/55 px-2 py-0.5 text-[13px] font-extrabold text-white shadow"
                    style={{
                      fontSize: count > 10 ? "11px" : count > 6 ? "12px" : "13px",
                    }}
                  >
                    {i + 1}.{shortLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 중앙 허브 */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div
              className={`flex h-20 w-20 items-center justify-center rounded-full border-4 bg-white text-center shadow-lg ${
                !done && stage === "suspense"
                  ? "border-red-500 text-red-600"
                  : done
                    ? "border-emerald-500 text-emerald-700"
                    : "border-slate-800 text-ink"
              }`}
            >
              <span className="text-base font-extrabold leading-tight">
                {!done && stage === "suspense" ? (
                  <Flame size={30} className="mx-auto animate-pulse" />
                ) : done ? (
                  <Trophy size={30} className="mx-auto" />
                ) : (
                  <>
                    전설
                    <br />
                    룰렛
                  </>
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 지원자 목록 */}
      <ul className="space-y-2">
        {pool.map((app, i) => {
          const isWinner = done && winnerIndex === i;
          const isCurrent = !done && activeIdx === i;
          return (
            <li
              key={app.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 transition-colors ${
                isWinner
                  ? "border-emerald-400 bg-emerald-50"
                  : isCurrent
                    ? "border-brand bg-tint"
                    : "border-line bg-white"
              }`}
            >
              <span className="flex items-center gap-3 text-lg font-bold text-ink">
                <span
                  className="inline-block h-5 w-5 shrink-0 rounded-full border border-white shadow"
                  style={{ backgroundColor: wheelColor(i) }}
                />
                {i + 1}. {memberName(app.user_id)}
              </span>
              {isWinner ? (
                <Badge tone="green">🏆 당첨</Badge>
              ) : isCurrent ? (
                <Badge tone="blue">◀ 가리킴</Badge>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
