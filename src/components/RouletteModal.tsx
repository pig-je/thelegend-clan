"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, RotateCw, Trophy, Volume2, VolumeX } from "lucide-react";
import { useClan } from "./ClanProvider";
import { Alert, InfoLine, Modal } from "./ui";
import { generateSeed, pickIndexFromSeed } from "@/lib/roulette";
import { formatDateTime } from "@/lib/date";
import { calculateSettlement, formatAdena } from "@/lib/settlement";
import type { ClanItem, ItemApplication, RouletteLog } from "@/lib/types";
import { Confetti } from "./draws/Confetti";
import { WheelStage } from "./draws/WheelStage";
import { RaceStage } from "./draws/RaceStage";
import { LadderStage } from "./draws/LadderStage";
import { SurvivalStage } from "./draws/SurvivalStage";
import { DRAW_MODES, getModeMeta, type DrawMode } from "./draws/modes";

type Phase = "idle" | "running" | "done";

export function RouletteModal({
  item,
  onClose,
  onFinished,
}: {
  item: ClanItem;
  onClose: () => void;
  onFinished: (message: string) => void;
}) {
  const { getDrawPool, commitRoulette, memberName, getMember, currentUser, state } = useClan();
  const [copiedDist, setCopiedDist] = useState(false);

  const sourceEvent = state.events.find((e) => e.id === item.source_event_id);
  const attendeeIds = Array.from(
    new Set(state.attendance.filter((a) => a.event_id === item.source_event_id).map((a) => a.user_id))
  );
  const effectiveFeeRate = item.fee_rate ?? state.defaultFeeRate;
  const distCalc = calculateSettlement(item.sale_price, effectiveFeeRate, attendeeIds.length);
  const attendeeSummaryLines = attendeeIds.map((uid) => {
    const m = getMember(uid);
    const idText = m?.login_id ?? uid.slice(0, 8);
    return `${memberName(uid)} (ID: ${idText}) · ${formatAdena(distCalc.perPerson)}`;
  });

  const handleCopyDistribution = () => {
    const header = [
      `[${item.name}] 분배 명단`,
      `습득: ${formatDateTime(item.acquired_at)}`,
      `보스: ${sourceEvent ? sourceEvent.title : "출처 없음"}`,
      `판매가: ${formatAdena(item.sale_price)} (공제 ${effectiveFeeRate}% · ${attendeeIds.length}명)`,
      `1인당: ${formatAdena(distCalc.perPerson)}`,
      "",
      ...attendeeSummaryLines,
    ].join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(header).catch(() => {});
    }
    setCopiedDist(true);
    window.setTimeout(() => setCopiedDist(false), 2000);
  };

  // 모달을 연 순간의 지원자 순서를 고정합니다. (이미 당첨 완료된 데모 재시도는 전체 지원자로 폴백)
  const [pool] = useState<ItemApplication[]>(() => {
    const active = getDrawPool(item.id);
    if (active.length > 0) return active;
    return state.applications.filter(
      (a) => a.item_id === item.id && a.status !== "cancelled" && a.status !== "forfeited"
    );
  });
  const [excludedNames] = useState<string[]>(() =>
    state.applications
      .filter((a) => a.item_id === item.id && a.status === "forfeited")
      .map((a) => memberName(a.user_id))
  );

  const [mode, setMode] = useState<DrawMode>("wheel");
  const [phase, setPhase] = useState<Phase>("idle");
  const [spinRound, setSpinRound] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [seed, setSeed] = useState("");
  const [winnerIndex, setWinnerIndex] = useState(-1);
  const [log, setLog] = useState<RouletteLog | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);
  soundRef.current = soundOn;
  const committedSeedRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.close().catch(() => {});
        audioRef.current = null;
      }
    };
  }, []);

  const isRedraw = excludedNames.length > 0;
  const count = pool.length;
  const meta = getModeMeta(mode);

  /** 음소거면 null, 아니면 AudioContext를 준비해 돌려줍니다. */
  const getAudio = useCallback((): AudioContext | null => {
    if (!soundRef.current || typeof window === "undefined") return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!audioRef.current) audioRef.current = new AC();
      if (audioRef.current.state === "suspended") {
        audioRef.current.resume().catch(() => {});
      }
      return audioRef.current;
    } catch {
      return null;
    }
  }, []);

  const handleStart = () => {
    if (phase !== "idle" || count === 0) return;
    setError(null);
    setLog(null);
    committedSeedRef.current = null;
    const newSeed = generateSeed();
    const newWinnerIndex = pickIndexFromSeed(newSeed, count);
    setSeed(newSeed);
    setWinnerIndex(newWinnerIndex);
    setPhase("running");
    // 사용자 클릭 제스처 안에서 오디오 컨텍스트를 미리 깨워 둡니다.
    getAudio();
  };

  const handleComplete = useCallback(
    (usedSeed: string) => {
      if (committedSeedRef.current === usedSeed) return;
      committedSeedRef.current = usedSeed;
      const created = commitRoulette(item.id, usedSeed);
      if (created) {
        setLog(created);
        setPhase("done");
        onFinished(`🎉 ${getModeMeta(mode).resultWord} 완료! 당첨자: ${memberName(created.winner_id)}`);
        return;
      }
      // 데모 재실행 시 이미 drawn 상태면 로컬 프리뷰 로그로 계속 체험 가능하게 표시
      const wIdx = pickIndexFromSeed(usedSeed, pool.length);
      const fallbackWinner = pool[wIdx]?.user_id ?? pool[0]?.user_id ?? "";
      setLog({
        id: `demo-retry-${spinRound}-${usedSeed}`,
        item_id: item.id,
        round: spinRound,
        seed: usedSeed,
        applicants_json: pool.map((a) => ({
          user_id: a.user_id,
          char_name: memberName(a.user_id),
        })),
        excluded_user_ids_json: [],
        winner_id: fallbackWinner,
        drawn_by: currentUser.id,
        drawn_at: new Date().toISOString(),
      });
      setPhase("done");
    },
    [commitRoulette, currentUser.id, item.id, memberName, mode, onFinished, pool, spinRound]
  );

  const handleRetryDemo = () => {
    committedSeedRef.current = null;
    setError(null);
    setLog(null);
    setSeed("");
    setSpinRound((r) => r + 1);
    setPhase("idle");
  };

  const stageProps = {
    pool,
    memberName,
    seed,
    winnerIndex,
    done: phase === "done",
    getAudio,
    onComplete: handleComplete,
  };

  return (
    <Modal
      open
      onClose={onClose}
      closable={phase !== "running"}
      title={isRedraw ? "기존 지원자 재추첨" : "전설 행운 뽑기"}
    >
      <div className="relative space-y-4 overflow-hidden">
        {/* 당첨 콘페티 폭죽 */}
        {phase === "done" ? <Confetti /> : null}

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
            {soundOn ? (
              <Volume2 size={20} className="text-brand" />
            ) : (
              <VolumeX size={20} className="text-muted" />
            )}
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
            <Alert tone="slate">지원자가 없어서 뽑기를 진행할 수 없어요.</Alert>
            <button type="button" onClick={onClose} className="btn-secondary">
              닫기
            </button>
          </>
        ) : phase === "idle" ? (
          <>
            {/* 2x2 뽑기 방식 선택 탭 */}
            <div>
              <p className="mb-2 text-[17px] font-extrabold text-ink">
                🎲 뽑기 방식을 골라 주세요
              </p>
              <div className="grid grid-cols-2 gap-3">
                {DRAW_MODES.map((m) => {
                  const selected = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      aria-pressed={selected}
                      className={`flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition-colors ${
                        selected
                          ? "border-brand bg-tint ring-2 ring-brand/30"
                          : "border-line bg-white hover:bg-canvas"
                      }`}
                    >
                      <span
                        className={`text-[19px] font-extrabold leading-tight ${
                          selected ? "text-blue-800" : "text-ink"
                        }`}
                      >
                        {m.emoji} {m.name}
                      </span>
                      <span
                        className={`text-[16px] font-bold ${
                          selected ? "text-blue-700" : "text-muted"
                        }`}
                      >
                        {m.tagline}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border-2 border-line bg-canvas px-4 py-3">
              <p className="text-[17px] font-bold leading-snug text-body">{meta.description}</p>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="btn-primary min-h-[62px] text-xl shadow-lg"
            >
              <RotateCw size={24} /> {meta.cta}
            </button>
            <p className="text-center text-[16px] font-semibold text-muted">
              {meta.hint} (모든 방식 시드 검증 공정 추첨)
            </p>
          </>
        ) : (
          <>
            {/* 진행 · 완료 무대 (선택한 모드별 연출) */}
            {mode === "wheel" ? <WheelStage {...stageProps} /> : null}
            {mode === "race" ? <RaceStage {...stageProps} /> : null}
            {mode === "ladder" ? <LadderStage {...stageProps} /> : null}
            {mode === "survival" ? <SurvivalStage {...stageProps} /> : null}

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
                  <InfoLine label="뽑기 방식">
                    {meta.emoji} {meta.name}
                  </InfoLine>
                  <InfoLine label="습득 일시">{formatDateTime(item.acquired_at)}</InfoLine>
                  <InfoLine label="보스 이름">{sourceEvent ? sourceEvent.title : "출처 없음"}</InfoLine>
                  <InfoLine label="추첨 라운드">{log.round}회차</InfoLine>
                  <InfoLine label="난수 시드">
                    <span className="font-mono tracking-wider">{log.seed}</span>
                  </InfoLine>
                  <InfoLine label="지원자 수">{log.applicants_json.length}명</InfoLine>
                  <InfoLine label="추첨 관리자">{memberName(log.drawn_by)}</InfoLine>
                  <InfoLine label="추첨 시각">{formatDateTime(log.drawn_at)}</InfoLine>
                </div>

                {/* 출석 혈원 ID + 1인당 분배금 */}
                <div className="space-y-2 rounded-2xl border-2 border-blue-200 bg-tint px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-lg font-extrabold text-blue-900">
                      출석 혈원 · 1인당 분배금 ({attendeeIds.length}명)
                    </p>
                    {attendeeIds.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleCopyDistribution}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-brand bg-white px-3.5 text-base font-extrabold text-brand hover:bg-blue-50"
                      >
                        <Copy size={18} /> {copiedDist ? "복사됨!" : "명단 복사"}
                      </button>
                    ) : null}
                  </div>
                  <p className="text-[15px] font-bold text-blue-800">
                    판매가 {formatAdena(item.sale_price)} · 공제 {effectiveFeeRate}% · 1인당 {formatAdena(distCalc.perPerson)}
                  </p>
                  {attendeeIds.length === 0 ? (
                    <p className="text-[16px] font-semibold text-body">출석 기록된 혈원이 없어요.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {attendeeIds.map((uid) => {
                        const m = getMember(uid);
                        return (
                          <li
                            key={uid}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-[16px] font-bold text-ink"
                          >
                            <span>
                              {memberName(uid)}{" "}
                              <span className="font-mono text-[15px] font-semibold text-muted">
                                (ID: {m?.login_id ?? uid.slice(0, 8)})
                              </span>
                            </span>
                            <span className="font-extrabold text-brand">
                              {formatAdena(distCalc.perPerson)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <p className="text-center text-base font-semibold text-muted">
                  이 결과는 룰렛 기록에 영구 저장됐어요. (시드 값 % 지원자 수 = 당첨 순번)
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleRetryDemo}
                    className="btn-secondary min-h-[58px] text-lg"
                  >
                    <RotateCw size={22} /> 다시 돌려보기 (데모)
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-primary min-h-[58px] text-xl"
                  >
                    <CheckCircle2 size={24} /> 확인
                  </button>
                </div>
              </div>
            ) : null}

            {phase === "done" ? <p className="sr-only">시드 {seed}</p> : null}
          </>
        )}
      </div>
    </Modal>
  );
}
