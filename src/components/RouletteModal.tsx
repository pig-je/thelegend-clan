"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Flame, RotateCw, Trophy, Volume2, VolumeX } from "lucide-react";
import { useClan } from "./ClanProvider";
import { Alert, Badge, InfoLine, Modal } from "./ui";
import { generateSeed, pickIndexFromSeed, wheelColor } from "@/lib/roulette";
import { formatDateTime } from "@/lib/date";
import type { ClanItem, RouletteLog } from "@/lib/types";

type Phase = "idle" | "spinning" | "done";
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

function playTick(ctx: AudioContext | null, intensity: number) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = intensity > 0.6 ? "triangle" : "sine";
    // 마지막에 갈수록 조금 더 높고 긴장감 있는 틱
    osc.frequency.setValueAtTime(520 + intensity * 420, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08 + intensity * 0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  } catch {
    // 오디오 컨텍스트 제한 환경은 조용히 무시
  }
}

function playFanfare(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.1;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // 무시
  }
}

const CONFETTI_COLORS = ["#f59e0b", "#2563eb", "#10b981", "#ef4444", "#a855f7", "#ec4899"];

export function RouletteModal({
  item,
  onClose,
  onFinished,
}: {
  item: ClanItem;
  onClose: () => void;
  onFinished: (message: string) => void;
}) {
  const { getDrawPool, commitRoulette, memberName, state } = useClan();

  // 모달을 연 순간의 지원자 순서를 고정합니다.
  const [pool] = useState(() => getDrawPool(item.id));
  const [excludedNames] = useState(() =>
    state.applications
      .filter((a) => a.item_id === item.id && a.status === "forfeited")
      .map((a) => memberName(a.user_id))
  );

  const [phase, setPhase] = useState<Phase>("idle");
  const [stage, setStage] = useState<Stage>("fast");
  const [soundOn, setSoundOn] = useState(true);
  const [seed, setSeed] = useState("");
  const [rotation, setRotation] = useState(0);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [tickBump, setTickBump] = useState(false);
  const [log, setLog] = useState<RouletteLog | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const lastSegmentRef = useRef<number>(-1);
  const bumpTimerRef = useRef<number | null>(null);
  const soundRef = useRef(true);
  soundRef.current = soundOn;

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
      if (audioRef.current) {
        audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, []);

  const isRedraw = excludedNames.length > 0;
  const count = pool.length;
  const seg = count > 0 ? 360 / count : 360;

  const ensureAudio = () => {
    if (!soundRef.current || typeof window === "undefined") return null;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!audioRef.current) audioRef.current = new AC();
      if (audioRef.current.state === "suspended") {
        audioRef.current.resume().catch(() => {});
      }
      return audioRef.current;
    } catch {
      return null;
    }
  };

  const handleSpin = () => {
    if (phase !== "idle" || count === 0) return;
    setError(null);
    const ctx = ensureAudio();
    const newSeed = generateSeed();
    const winnerIndex = pickIndexFromSeed(newSeed, count);

    // 당첨 칸의 경계에 아주 가깝게(아슬아슬한 긴장감!) 떨어지도록 -28%~+28% 미세 오프셋
    const seedByte = parseInt(newSeed.slice(6, 8), 16) || 128;
    const edgeSign = seedByte % 2 === 0 ? 1 : -1;
    const nearEdgeRatio = count > 1 ? edgeSign * (0.28 + ((seedByte % 15) / 100)) : 0;
    const jitter = nearEdgeRatio * seg;
    const center = winnerIndex * seg + seg / 2 + jitter;

    // 9바퀴~11바퀴 회전으로 묵직한 속도감!
    const extraTurns = 9 + (seedByte % 3);
    const target = 360 * extraTurns + (360 - center);

    setSeed(newSeed);
    setPhase("spinning");
    setStage("fast");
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
      const normalized = ((360 - (currentDeg % 360)) + 360) % 360;
      const segIdx = Math.floor(normalized / seg) % count;
      const totalPassed = Math.floor((currentDeg + 0.001) / seg);

      if (totalPassed !== lastSegmentRef.current) {
        lastSegmentRef.current = totalPassed;
        setActiveIdx(segIdx);
        setTickBump(true);
        if (bumpTimerRef.current !== null) window.clearTimeout(bumpTimerRef.current);
        bumpTimerRef.current = window.setTimeout(() => setTickBump(false), 75);
        if (soundRef.current) playTick(ctx, t);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setActiveIdx(winnerIndex);
        if (soundRef.current) playFanfare(ctx);
        const created = commitRoulette(item.id, newSeed);
        if (!created) {
          setPhase("idle");
          setError("추첨을 기록하지 못했어요. 다시 한 번 눌러 주세요.");
          return;
        }
        setLog(created);
        setPhase("done");
        onFinished(`🎉 룰렛 완료! 당첨자: ${memberName(created.winner_id)}`);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const stops = pool
    .map((_, i) => {
      const start = (i / count) * 360;
      const end = ((i + 1) / count) * 360;
      return `${wheelColor(i)} ${start}deg ${end}deg`;
    })
    .join(", ");
  const wheelBackground = count === 1 ? wheelColor(0) : `conic-gradient(${stops})`;

  const winnerId = log?.winner_id ?? null;
  const activeCandidate = pool[activeIdx];

  return (
    <Modal
      open
      onClose={onClose}
      closable={phase !== "spinning"}
      title={isRedraw ? "기존 지원자 재추첨" : "전설 라이브 룰렛"}
    >
      <div className="relative space-y-4 overflow-hidden">
        {/* 당첨 콘페티 폭죽 */}
        {phase === "done" ? (
          <div aria-hidden className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {Array.from({ length: 18 }).map((_, i) => (
              <span
                key={i}
                className="absolute top-[-12px] h-3.5 w-2.5 rounded-sm opacity-90 animate-bounce"
                style={{
                  left: `${5 + ((i * 5.2) % 90)}%`,
                  backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDuration: `${0.7 + (i % 5) * 0.18}s`,
                  animationDelay: `${(i % 6) * 0.06}s`,
                  transform: `rotate(${i * 23}deg)`,
                }}
              />
            ))}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 rounded-2xl bg-canvas px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold text-ink">{item.name}</p>
            <p className="text-[16px] font-semibold text-body">
              지원자 {count}명 · {isRedraw ? "포기한 당첨자는 빠졌어요" : "1명을 뽑아요"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            aria-label={soundOn ? "효과음 끄기" : "효과음 켜기"}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border-2 border-line bg-white px-3 text-base font-bold text-ink hover:bg-tint"
          >
            {soundOn ? <Volume2 size={20} className="text-brand" /> : <VolumeX size={20} className="text-muted" />}
            {soundOn ? "소리 켜짐" : "음소거"}
          </button>
        </div>

        {excludedNames.length > 0 ? (
          <Alert tone="amber">
            포기한 당첨자({excludedNames.join(", ")})는 빼고 다시 뽑아요.
          </Alert>
        ) : null}

        {error ? <Alert tone="red">{error}</Alert> : null}

        {count === 0 ? (
          <>
            <Alert tone="slate">지원자가 없어서 룰렛을 돌릴 수 없어요.</Alert>
            <button type="button" onClick={onClose} className="btn-secondary">
              닫기
            </button>
          </>
        ) : (
          <>
            {/* 실시간 가리키는 후보 대형 창 */}
            <div
              className={`rounded-2xl border-2 px-4 py-3 text-center transition-colors ${
                phase === "done"
                  ? "border-emerald-400 bg-emerald-50"
                  : phase === "spinning" && stage === "suspense"
                    ? "animate-pulse border-red-400 bg-red-50"
                    : phase === "spinning"
                      ? "border-brand bg-tint"
                      : "border-line bg-white"
              }`}
            >
              <p className="text-[15px] font-extrabold text-muted">
                {phase === "done"
                  ? "🏆 최종 당첨!!"
                  : phase === "spinning"
                    ? stage === "suspense"
                      ? "🔥 아슬아슬!! 멈추기 직전!!"
                      : stage === "slow"
                        ? "두근두근... 감속 중!"
                        : "초고속 회전 중!!"
                    : "현재 바늘 아래"}
              </p>
              <p
                className={`mt-0.5 text-[28px] font-extrabold leading-tight ${
                  phase === "done"
                    ? "text-emerald-900"
                    : phase === "spinning" && stage === "suspense"
                      ? "text-red-700"
                      : "text-ink"
                }`}
              >
                {activeCandidate ? memberName(activeCandidate.user_id) : "-"}
              </p>
            </div>

            {/* 룰렛 바퀴 + 틱틱 화살표 + 이름 라벨 */}
            <div className="flex flex-col items-center">
              <div
                className={`relative mt-2 h-[296px] w-[296px] rounded-full p-2 transition-shadow sm:h-[320px] sm:w-[320px] ${
                  phase === "spinning" && stage === "suspense"
                    ? "ring-4 ring-red-400/70 shadow-2xl"
                    : phase === "done"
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
                      phase === "spinning" && (i + (activeIdx % 2)) % 2 === 0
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
                      phase === "spinning" && stage === "suspense"
                        ? "border-red-500 text-red-600"
                        : phase === "done"
                          ? "border-emerald-500 text-emerald-700"
                          : "border-slate-800 text-ink"
                    }`}
                  >
                    <span className="text-base font-extrabold leading-tight">
                      {phase === "spinning" && stage === "suspense" ? (
                        <Flame size={30} className="mx-auto animate-pulse" />
                      ) : phase === "done" ? (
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
                const isWinner = phase === "done" && winnerId === app.user_id;
                const isCurrent = phase === "spinning" && activeIdx === i;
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

            {phase === "done" && log ? (
              <div className="space-y-3">
                <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-50 px-5 py-5 text-center shadow-md">
                  <p className="flex items-center justify-center gap-2 text-lg font-extrabold text-emerald-800">
                    <Trophy size={24} /> 당첨자 확정!
                  </p>
                  <p className="mt-1 text-[34px] font-extrabold leading-tight text-emerald-900">
                    {memberName(log.winner_id)}
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-canvas px-4 py-2">
                  <InfoLine label="추첨 라운드">{log.round}회차</InfoLine>
                  <InfoLine label="난수 시드">
                    <span className="font-mono tracking-wider">{log.seed}</span>
                  </InfoLine>
                  <InfoLine label="지원자 수">{log.applicants_json.length}명</InfoLine>
                  <InfoLine label="추첨 관리자">{memberName(log.drawn_by)}</InfoLine>
                  <InfoLine label="추첨 시각">{formatDateTime(log.drawn_at)}</InfoLine>
                </div>
                <p className="text-center text-base font-semibold text-muted">
                  이 결과는 룰렛 기록에 영구 저장됐어요. (시드 값 % 지원자 수 = 당첨 순번)
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary min-h-[58px] text-xl"
                >
                  <CheckCircle2 size={24} /> 확인
                </button>
              </div>
            ) : null}

            {phase === "idle" ? (
              <>
                <button
                  type="button"
                  onClick={handleSpin}
                  className="btn-primary min-h-[62px] text-xl shadow-lg"
                >
                  <RotateCw size={24} /> 두근두근 룰렛 돌리기!
                </button>
                <p className="text-center text-base font-semibold text-muted">
                  약 6.8초 동안 돌아가며 소리와 함께 멈춰요. (시드 검증 공정 추첨)
                </p>
              </>
            ) : null}
            {phase === "done" ? <p className="sr-only">시드 {seed}</p> : null}
          </>
        )}
      </div>
    </Modal>
  );
}
