"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { wheelColor } from "@/lib/roulette";
import { playChime, playFanfare, playTick } from "./audio";
import { mulberry32 } from "./random";
import type { DrawStageProps } from "./types";

const RACE_DURATION_MS = 7500;

interface Frame {
  t: number;
  p: number;
}

interface RunnerNoise {
  phase1: number;
  freq1: number;
  amp1: number;
  phase2: number;
  freq2: number;
  amp2: number;
  stumbleT: number;
  stumbleDepth: number;
}

interface RacePlan {
  frames: Frame[][];
  noises: RunnerNoise[];
  count: number;
  winnerIndex: number;
}

/**
 * 레이스 궤적 계획 (시드로 완전 결정론적).
 * - 0~84%: 러너마다 다른 속도 + 사인파 버스트 + 휘청(스텀블)로 선두가 여러 번 바뀜
 * - 84~97.5%: 무리 압축 -> 초접전 팩 -> 라이벌과 찰나의 선두 교대
 * - 마지막 순간: 시드가 정한 당첨자가 100%로 결승선을 가장 먼저 통과
 */
function buildRacePlan(seed: string, count: number, winnerIndex: number): RacePlan {
  const rand = mulberry32(`race:${seed}`);
  const frames: Frame[][] = Array.from({ length: count }, () => [{ t: 0, p: 0 }]);
  const cur = new Array<number>(count).fill(0);

  const earlyTimes = [0.07, 0.17, 0.27, 0.37, 0.47, 0.57, 0.67, 0.76, 0.84];
  let prevAvg = 0;
  earlyTimes.forEach((t) => {
    const avg = t * 94;
    const delta = avg - prevAvg;
    prevAvg = avg;
    const raw = Array.from({ length: count }, () => 0.35 + rand() * 1.3);
    const mean = raw.reduce((a, b) => a + b, 0) / count;
    for (let i = 0; i < count; i += 1) {
      cur[i] += delta * (raw[i] / mean);
      frames[i].push({ t, p: cur[i] });
    }
  });

  // 0.84: 무리 압축 (초접전 팩)
  const mean84 = cur.reduce((a, b) => a + b, 0) / count;
  for (let i = 0; i < count; i += 1) {
    const compressed = 81.5 + (cur[i] - mean84) * 0.4;
    cur[i] = Math.max(76, Math.min(86, compressed));
    frames[i][frames[i].length - 1].p = cur[i];
  }

  // 0.90: 팩 밀집 [88, 91]
  for (let i = 0; i < count; i += 1) {
    cur[i] = 88 + rand() * 3;
    frames[i].push({ t: 0.9, p: cur[i] });
  }

  // 0.945: 라이벌 선두, 당첨자는 바짝 뒤
  let rival = winnerIndex;
  if (count > 1) {
    const others: number[] = [];
    for (let i = 0; i < count; i += 1) {
      if (i !== winnerIndex) others.push(i);
    }
    rival = others[Math.floor(rand() * others.length)];
  }
  for (let i = 0; i < count; i += 1) {
    if (i === winnerIndex) cur[i] = 93.4 + rand() * 1.2;
    else if (i === rival) cur[i] = 95.3 + rand() * 0.4;
    else cur[i] = 92 + rand() * 2.4;
    frames[i].push({ t: 0.945, p: cur[i] });
  }

  // 0.975: 당첨자 맹추격, 라이벌과 찰나의 선두 교대
  for (let i = 0; i < count; i += 1) {
    if (i === winnerIndex) cur[i] = 97.2 + rand() * 0.5;
    else if (i === rival) cur[i] = 97.9 + rand() * 0.3;
    else cur[i] = 95.3 + rand() * 1.5;
    frames[i].push({ t: 0.975, p: cur[i] });
  }

  // 1.0: 당첨자가 결승선 100%로 역전 통과! 나머지는 뒤에서 마무리
  for (let i = 0; i < count; i += 1) {
    if (i === winnerIndex) cur[i] = 100;
    else if (i === rival) cur[i] = 98.6 + rand() * 0.4;
    else cur[i] = 96.5 + rand() * 1.7;
    frames[i].push({ t: 1, p: cur[i] });
  }

  const noises: RunnerNoise[] = Array.from({ length: count }, () => ({
    phase1: rand(),
    freq1: 3.2 + rand() * 2.8,
    amp1: 0.8 + rand() * 0.8,
    phase2: rand(),
    freq2: 7.5 + rand() * 4.5,
    amp2: 0.35 + rand() * 0.5,
    stumbleT: 0.22 + rand() * 0.5,
    stumbleDepth: 1.0 + rand() * 1.2,
  }));

  return { frames, noises, count, winnerIndex };
}

function evalRunner(plan: RacePlan, i: number, t: number): number {
  const f = plan.frames[i];
  if (t >= 1) return f[f.length - 1].p;
  let k = 0;
  while (k < f.length - 2 && f[k + 1].t <= t) k += 1;
  const a = f[k];
  const b = f[k + 1];
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  let p = a.p + (b.p - a.p) * u;

  const n = plan.noises[i];
  const env = t < 0.76 ? 1 : Math.max(0, 1 - (t - 0.76) / 0.14);
  if (env > 0) {
    p +=
      env *
      (n.amp1 * Math.sin(2 * Math.PI * (n.freq1 * t + n.phase1)) +
        n.amp2 * Math.sin(2 * Math.PI * (n.freq2 * t + n.phase2)));
    const ds = (t - n.stumbleT) / 0.022;
    p -= env * n.stumbleDepth * Math.exp(-ds * ds);
  }
  const cap = i === plan.winnerIndex ? 99.4 : 99.2;
  return Math.max(0, Math.min(cap, p));
}

/**
 * 🏁 경마·달리기 모드 (~7.5초)
 * 지원자별 트랙을 🏇가 왼쪽에서 오른쪽 결승선까지 질주합니다.
 */
export function RaceStage({
  pool,
  memberName,
  seed,
  winnerIndex,
  done,
  getAudio,
  onComplete,
}: DrawStageProps) {
  const count = pool.length;
  const plan = useMemo(() => buildRacePlan(seed, count, winnerIndex), [seed, count, winnerIndex]);

  const [leaderIdx, setLeaderIdx] = useState(0);
  const [isSuspense, setIsSuspense] = useState(false);
  const runnerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const getAudioRef = useRef(getAudio);
  getAudioRef.current = getAudio;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (done || count === 0) return;

    const applyPositions = (t: number): number[] => {
      const positions: number[] = [];
      for (let i = 0; i < count; i += 1) {
        const p = evalRunner(plan, i, t);
        positions.push(p);
        const el = runnerRefs.current[i];
        if (el) {
          el.style.left = `${p}%`;
          el.style.transform = `translate(-${p}%, -50%)`;
        }
      }
      return positions;
    };

    let lastLeader = -1;
    let lastTensionTick = 0;
    let suspenseSet = false;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / RACE_DURATION_MS);
      const positions = applyPositions(t);

      let leader = 0;
      let best = -Infinity;
      for (let i = 0; i < count; i += 1) {
        if (positions[i] > best) {
          best = positions[i];
          leader = i;
        }
      }

      if (t < 1 && leader !== lastLeader) {
        lastLeader = leader;
        setLeaderIdx(leader);
        const ctx = getAudioRef.current();
        if (ctx) playTick(ctx, Math.min(0.9, 0.35 + t * 0.55));
      }

      if (!suspenseSet && t > 0.86) {
        suspenseSet = true;
        setIsSuspense(true);
      }

      if (t > 0.8 && now - lastTensionTick > 200) {
        lastTensionTick = now;
        const ctx = getAudioRef.current();
        if (ctx) playTick(ctx, 0.5 + Math.max(0, t - 0.8) * 2.5);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        applyPositions(1);
        setLeaderIdx(winnerIndex);
        const ctx = getAudioRef.current();
        if (ctx) {
          playChime(ctx);
          playFanfare(ctx);
        }
        onCompleteRef.current(seed);
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [done, count, plan, seed, winnerIndex]);

  const leaderApp = pool[leaderIdx];

  return (
    <div className="space-y-3">
      {/* 실시간 1등 현황판 */}
      <div
        className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${
          done
            ? "border-emerald-400 bg-emerald-50"
            : isSuspense
              ? "animate-pulse border-red-400 bg-red-50"
              : "border-brand bg-tint"
        }`}
      >
        <p className="text-[16px] font-extrabold text-muted">
          {done ? "🏆 최종 1등!!" : isSuspense ? "🔥 초접전!! 결승선 직전!!" : "실시간 1등 질주 중!!"}
        </p>
        <p
          className={`mt-0.5 text-[28px] font-extrabold leading-tight ${
            done ? "text-emerald-900" : isSuspense ? "text-red-700" : "text-ink"
          }`}
        >
          🏇 {leaderApp ? memberName(leaderApp.user_id) : "-"}
        </p>
      </div>

      {/* 트랙 머리글 */}
      <div className="flex items-center gap-2">
        <span className="w-[136px] shrink-0 text-[16px] font-extrabold text-muted">출발</span>
        <span className="flex-1 text-right text-[16px] font-extrabold text-muted">결승선 🏁</span>
      </div>

      {/* 레인 스택 */}
      <div className="space-y-2">
        {pool.map((app, i) => (
          <div key={app.id} className="flex items-center gap-2">
            <div className="flex w-[136px] shrink-0 items-center gap-1.5">
              <span className="w-4 shrink-0 text-center text-[16px] font-extrabold text-muted">
                {i + 1}
              </span>
              <span
                className="inline-block h-4 w-4 shrink-0 rounded-full border border-white shadow"
                style={{ backgroundColor: wheelColor(i) }}
              />
              <span className="truncate text-[16px] font-extrabold text-ink">
                {memberName(app.user_id)}
              </span>
            </div>
            <div className="relative h-11 flex-1 overflow-hidden rounded-xl border-2 border-line bg-canvas">
              {/* 차선 눈금 */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  backgroundImage: "linear-gradient(90deg, #e2e8f0 1px, transparent 1px)",
                  backgroundSize: "22px 100%",
                }}
              />
              {/* 체커 결승선 */}
              <div
                aria-hidden
                className="absolute inset-y-0 right-0 z-0 w-3"
                style={{
                  backgroundImage:
                    "conic-gradient(#0f172a 25%, #ffffff 0 50%, #0f172a 0 75%, #ffffff 0)",
                  backgroundSize: "8px 8px",
                }}
              />
              {/* 달리는 말 */}
              <div
                ref={(el) => {
                  runnerRefs.current[i] = el;
                }}
                className="absolute top-1/2 z-10 will-change-transform"
                style={{ left: "0%", transform: "translate(0%, -50%)" }}
              >
                <span className="inline-block animate-run-bob">
                  <span
                    className="inline-block text-[26px] leading-none"
                    style={{ transform: "scaleX(-1)" }}
                  >
                    🏇
                  </span>
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
