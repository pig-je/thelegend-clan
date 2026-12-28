"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { wheelColor } from "@/lib/roulette";
import { playFanfare, playTick } from "./audio";
import { mulberry32 } from "./random";
import type { DrawStageProps } from "./types";

const LADDER_DURATION_MS = 6500;
const DIRECT_DURATION_MS = 1400;
const ROW_H = 46;
const PAD_Y = 14;

interface LadderRung {
  row: number;
  col: number;
}

interface Point {
  x: number;
  y: number;
}

interface LadderPlan {
  width: number;
  height: number;
  rowCount: number;
  rungs: LadderRung[];
  colX: (col: number) => number;
  trophyCol: number;
  path: Point[];
  cumLen: number[];
  totalLength: number;
  tickDistances: number[];
  turnDistances: number[];
  turnRungs: { row: number; col: number }[];
}

function traceUp(count: number, rowCount: number, rungSet: Set<string>, startCol: number) {
  let col = startCol;
  let turns = 0;
  const turnRungs: { row: number; col: number }[] = [];
  for (let r = rowCount - 1; r >= 0; r -= 1) {
    if (col > 0 && rungSet.has(`${r}:${col - 1}`)) {
      turnRungs.push({ row: r, col: col - 1 });
      col -= 1;
      turns += 1;
    } else if (col < count - 1 && rungSet.has(`${r}:${col}`)) {
      turnRungs.push({ row: r, col });
      col += 1;
      turns += 1;
    }
  }
  return { topCol: col, turns, turnRungs };
}

/**
 * 사다리 계획 (시드로 결정론적).
 * - 가로 발판은 한 줄에 이웃하지 않게 무작위 배치
 * - 위에서 아래로 내려가면 열의 순서가 뒤바뀌는 순열(전단사)이 됨
 * - 당첨자(winnerIndex) 열에서 출발한 경로가 도착하는 아래 칸이 🏆 당첨 자리
 * - 나머지 아래 칸은 모두 꽝 (각자 다른 꽝으로 1:1 대응)
 */
function buildLadder(seed: string, count: number, winnerIndex: number): LadderPlan {
  const colW =
    count === 1 ? 160 : count === 2 ? 132 : count === 3 ? 108 : count === 4 ? 92 : count === 5 ? 82 : 68;
  const width = colW * count;
  const colX = (c: number) => colW * (c + 0.5);

  if (count === 1) {
    const height = 190;
    const path: Point[] = [
      { x: colX(0), y: height },
      { x: colX(0), y: 0 },
    ];
    return {
      width,
      height,
      rowCount: 0,
      rungs: [],
      colX,
      trophyCol: 0,
      path,
      cumLen: [0, height],
      totalLength: height,
      tickDistances: [height / 2],
      turnDistances: [],
      turnRungs: [],
    };
  }

  const rowCount = count === 2 ? 5 : 7;
  const rand = mulberry32(`ladder:${seed}`);
  let rungs: LadderRung[] = [];
  let rungSet = new Set<string>();
  let trophyCol = winnerIndex;
  let turnRungs: { row: number; col: number }[] = [];

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidateRungs: LadderRung[] = [];
    const candidateSet = new Set<string>();
    for (let r = 0; r < rowCount; r += 1) {
      let c = 0;
      while (c < count - 1) {
        if (rand() < 0.42) {
          candidateRungs.push({ row: r, col: c });
          candidateSet.add(`${r}:${c}`);
          c += 2;
        } else {
          c += 1;
        }
      }
    }
    const pos = Array.from({ length: count }, (_, i) => i);
    for (let r = 0; r < rowCount; r += 1) {
      for (let c = 0; c < count - 1; c += 1) {
        if (candidateSet.has(`${r}:${c}`)) {
          const tmp = pos[c];
          pos[c] = pos[c + 1];
          pos[c + 1] = tmp;
        }
      }
    }
    const dest = new Array<number>(count).fill(0);
    for (let bottom = 0; bottom < count; bottom += 1) dest[pos[bottom]] = bottom;

    const candidateTrophy = dest[winnerIndex];
    const trace = traceUp(count, rowCount, candidateSet, candidateTrophy);
    if (trace.topCol !== winnerIndex) continue;

    rungs = candidateRungs;
    rungSet = candidateSet;
    trophyCol = candidateTrophy;
    turnRungs = trace.turnRungs;

    if (count <= 2 || trace.turns >= 2 || attempt === 39) break;
  }

  const height = PAD_Y * 2 + rowCount * ROW_H;
  const path: Point[] = [];
  const addPoint = (p: Point) => {
    const last = path[path.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) return;
    path.push(p);
  };

  // 🏆 아래 칸에서 위쪽으로 거꾸로 추적합니다.
  let c = trophyCol;
  addPoint({ x: colX(c), y: height });
  for (let r = rowCount - 1; r >= 0; r -= 1) {
    const y = PAD_Y + (r + 0.5) * ROW_H;
    addPoint({ x: colX(c), y });
    if (c > 0 && rungSet.has(`${r}:${c - 1}`)) {
      c -= 1;
      addPoint({ x: colX(c), y });
    } else if (c < count - 1 && rungSet.has(`${r}:${c}`)) {
      c += 1;
      addPoint({ x: colX(c), y });
    }
  }
  addPoint({ x: colX(c), y: 0 });

  const cumLen: number[] = [0];
  for (let i = 1; i < path.length; i += 1) {
    cumLen.push(cumLen[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
  }
  const totalLength = cumLen[cumLen.length - 1] || 1;
  const tickDistances = cumLen.slice(1, -1).filter((d) => d > 0 && d < totalLength);

  const turnDistances: number[] = [];
  for (let i = 1; i < path.length; i += 1) {
    if (Math.abs(path[i].x - path[i - 1].x) > 0.01) turnDistances.push(cumLen[i]);
  }

  return {
    width,
    height,
    rowCount,
    rungs,
    colX,
    trophyCol,
    path,
    cumLen,
    totalLength,
    tickDistances,
    turnDistances,
    turnRungs,
  };
}

function partialPath(
  path: Point[],
  cumLen: number[],
  d: number
): { points: Point[]; tip: Point } {
  const total = cumLen[cumLen.length - 1];
  if (d <= 0) return { points: [path[0]], tip: path[0] };
  if (d >= total) return { points: path, tip: path[path.length - 1] };
  let k = 0;
  while (k < cumLen.length - 2 && cumLen[k + 1] <= d) k += 1;
  const segLen = cumLen[k + 1] - cumLen[k];
  const u = segLen > 0 ? (d - cumLen[k]) / segLen : 0;
  const tip: Point = {
    x: path[k].x + (path[k + 1].x - path[k].x) * u,
    y: path[k].y + (path[k + 1].y - path[k].y) * u,
  };
  return { points: [...path.slice(0, k + 1), tip], tip };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 🪜 사다리타기 모드 (~6.5초)
 * 🏆 당첨 자리에서 위로 사다리를 거꾸로 타고 올라가 꼭대기의 당첨자를 밝혀냅니다.
 */
export function LadderStage({
  pool,
  memberName,
  seed,
  winnerIndex,
  done,
  getAudio,
  onComplete,
}: DrawStageProps) {
  const count = pool.length;
  const plan = useMemo(() => buildLadder(seed, count, winnerIndex), [seed, count, winnerIndex]);

  const [isNearTop, setIsNearTop] = useState(false);
  const [passedRungs, setPassedRungs] = useState<string[]>([]);

  const traceRef = useRef<SVGPolylineElement | null>(null);
  const glowRef = useRef<SVGPolylineElement | null>(null);
  const ballRef = useRef<SVGCircleElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const getAudioRef = useRef(getAudio);
  getAudioRef.current = getAudio;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (done || count === 0) return;

    const duration = count === 1 ? DIRECT_DURATION_MS : LADDER_DURATION_MS;
    const startTime = performance.now();
    let lastTickIdx = 0;
    let lastTurnCount = 0;
    let nearTop = false;

    const applyDist = (d: number) => {
      const { points, tip } = partialPath(plan.path, plan.cumLen, d);
      const str = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      traceRef.current?.setAttribute("points", str);
      glowRef.current?.setAttribute("points", str);
      ballRef.current?.setAttribute("cx", tip.x.toFixed(1));
      ballRef.current?.setAttribute("cy", tip.y.toFixed(1));
    };

    applyDist(0);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = easeInOutCubic(t);
      const d = plan.totalLength * eased;
      applyDist(d);

      while (lastTickIdx < plan.tickDistances.length && d >= plan.tickDistances[lastTickIdx]) {
        lastTickIdx += 1;
        const ctx = getAudioRef.current();
        if (ctx) playTick(ctx, 0.35 + eased * 0.45);
      }

      let turnsNow = 0;
      while (turnsNow < plan.turnDistances.length && d >= plan.turnDistances[turnsNow]) turnsNow += 1;
      if (turnsNow !== lastTurnCount) {
        lastTurnCount = turnsNow;
        const rung = plan.turnRungs[turnsNow - 1];
        if (rung) {
          const key = `${rung.row}:${rung.col}`;
          setPassedRungs((prev) => (prev.includes(key) ? prev : [...prev, key]));
        }
        const ctx = getAudioRef.current();
        if (ctx) playTick(ctx, 0.9);
      }

      if (!nearTop && t > 0.78) {
        nearTop = true;
        setIsNearTop(true);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        applyDist(plan.totalLength);
        setPassedRungs(plan.turnRungs.map((r) => `${r.row}:${r.col}`));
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
    };
  }, [done, count, plan, seed]);

  const winnerApp = pool[winnerIndex];

  return (
    <div className="space-y-3">
      {/* 배너 */}
      <div
        className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${
          done
            ? "border-emerald-400 bg-emerald-50"
            : isNearTop
              ? "animate-pulse border-red-400 bg-red-50"
              : "border-brand bg-tint"
        }`}
      >
        <p className="text-[16px] font-extrabold text-muted">
          {done
            ? "🏆 최종 당첨!!"
            : isNearTop
              ? "🔥 꼭대기 직전!!"
              : "🪜 🏆 자리에서 거꾸로 올라가는 중!"}
        </p>
        <p
          className={`mt-0.5 text-[26px] font-extrabold leading-tight ${
            done ? "text-emerald-900" : isNearTop ? "text-red-700" : "text-ink"
          }`}
        >
          {done
            ? winnerApp
              ? memberName(winnerApp.user_id)
              : "-"
            : isNearTop
              ? "두근두근... 누구일까요?"
              : "위로 올라갑니다!"}
        </p>
      </div>

      {/* 사다리 판 (인원이 많으면 가로 스크롤) */}
      <div className="overflow-x-auto pb-1">
        <div className="mx-auto" style={{ width: `${plan.width}px` }}>
          {/* 위: 지원자 이름 */}
          <div
            className="grid"
            style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
          >
            {pool.map((app, i) => {
              const isWinner = done && i === winnerIndex;
              return (
                <div
                  key={app.id}
                  className={`flex min-h-[56px] flex-col items-center justify-end px-0.5 pb-1 text-center ${
                    done && !isWinner ? "opacity-45" : ""
                  }`}
                >
                  <span
                    className="mb-0.5 inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: wheelColor(i) }}
                  />
                  <span
                    className={`break-all text-[16px] font-extrabold leading-tight ${
                      isWinner
                        ? "rounded-lg bg-emerald-100 px-1 text-emerald-900"
                        : "text-ink"
                    }`}
                  >
                    {memberName(app.user_id)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 사다리 SVG */}
          <svg
            viewBox={`0 0 ${plan.width} ${plan.height}`}
            className="block w-full"
            style={{ height: "auto" }}
            role="img"
            aria-label="사다리타기 판"
          >
            {Array.from({ length: count }).map((_, i) => (
              <line
                key={`v-${i}`}
                x1={plan.colX(i)}
                y1={count === 1 ? 0 : PAD_Y}
                x2={plan.colX(i)}
                y2={count === 1 ? plan.height : plan.height - PAD_Y}
                stroke="#cbd5e1"
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            ))}
            {plan.rungs.map((r) => {
              const key = `${r.row}:${r.col}`;
              const lit = passedRungs.includes(key);
              const y = PAD_Y + (r.row + 0.5) * ROW_H;
              return (
                <line
                  key={`r-${key}`}
                  x1={plan.colX(r.col)}
                  y1={y}
                  x2={plan.colX(r.col + 1)}
                  y2={y}
                  stroke={lit ? "#f59e0b" : "#cbd5e1"}
                  strokeWidth={lit ? 8 : 5.5}
                  strokeLinecap="round"
                />
              );
            })}
            {/* 뒤에서 빛나는 굵은 경로 */}
            <polyline
              ref={glowRef}
              fill="none"
              stroke="#60a5fa"
              strokeOpacity={0.35}
              strokeWidth={15}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 활성 당첨 경로 */}
            <polyline
              ref={traceRef}
              fill="none"
              stroke="#2563eb"
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* 따라 올라가는 공 */}
            <circle
              ref={ballRef}
              r={9}
              fill="#f59e0b"
              stroke="#ffffff"
              strokeWidth={3}
              cx={plan.path[0].x}
              cy={plan.path[0].y}
            />
          </svg>

          {/* 아래: 🏆 당첨 / 꽝 */}
          <div
            className="mt-1 grid"
            style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
          >
            {pool.map((_, i) => {
              const isTrophy = i === plan.trophyCol;
              return (
                <div
                  key={i}
                  className={`flex min-h-[58px] flex-col items-center justify-start px-0.5 pt-1 text-center text-[16px] font-extrabold leading-tight ${
                    isTrophy
                      ? done
                        ? "text-emerald-700"
                        : "text-amber-700"
                      : "text-muted"
                  }`}
                >
                  {isTrophy ? (
                    <span
                      className={`rounded-xl border-2 px-1.5 py-0.5 ${
                        done ? "border-emerald-400 bg-emerald-50" : "border-amber-400 bg-amber-50"
                      }`}
                    >
                      🏆
                      <br />
                      당첨
                    </span>
                  ) : (
                    <span className="rounded-xl bg-canvas px-2 py-0.5">꽝</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {count > 6 ? (
        <p className="text-center text-[16px] font-semibold text-muted">
          ← 옆으로 밀면 전체 사다리를 볼 수 있어요 →
        </p>
      ) : null}
    </div>
  );
}
