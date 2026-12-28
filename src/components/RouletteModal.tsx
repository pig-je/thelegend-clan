"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, RotateCw, Trophy } from "lucide-react";
import { useClan } from "./ClanProvider";
import { Alert, Badge, InfoLine, Modal } from "./ui";
import { generateSeed, pickIndexFromSeed, wheelColor } from "@/lib/roulette";
import { formatDateTime } from "@/lib/date";
import type { ClanItem, RouletteLog } from "@/lib/types";

type Phase = "idle" | "spinning" | "done";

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

  // 모달을 연 순간의 지원자 순서를 고정합니다 (추첨 후 상태가 바뀌어도 바퀴가 그대로 보이도록).
  const [pool] = useState(() => getDrawPool(item.id));
  const [excludedNames] = useState(() =>
    state.applications
      .filter((a) => a.item_id === item.id && a.status === "forfeited")
      .map((a) => memberName(a.user_id))
  );

  const [phase, setPhase] = useState<Phase>("idle");
  const [seed, setSeed] = useState("");
  const [rotation, setRotation] = useState(0);
  const [log, setLog] = useState<RouletteLog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isRedraw = excludedNames.length > 0;
  const count = pool.length;

  const handleSpin = () => {
    if (phase !== "idle" || count === 0) return;
    setError(null);
    const newSeed = generateSeed();
    const winnerIndex = pickIndexFromSeed(newSeed, count);
    const seg = 360 / count;
    const center = winnerIndex * seg + seg / 2;
    const target = 360 * 6 + (360 - center);
    setSeed(newSeed);
    setRotation(target);
    setPhase("spinning");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const created = commitRoulette(item.id, newSeed);
      if (!created) {
        setPhase("idle");
        setError("추첨을 기록하지 못했어요. 다시 한 번 눌러 주세요.");
        return;
      }
      setLog(created);
      setPhase("done");
      onFinished(`🎉 룰렛 완료! 당첨자: ${memberName(created.winner_id)}`);
    }, 4200);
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

  return (
    <Modal
      open
      onClose={onClose}
      closable={phase !== "spinning"}
      title={isRedraw ? "기존 지원자 재추첨" : "룰렛 추첨"}
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-canvas px-4 py-3">
          <p className="text-lg font-extrabold text-ink">{item.name}</p>
          <p className="text-[16px] font-semibold text-body">
            지원자 {count}명 · {isRedraw ? "포기한 당첨자는 빠졌어요" : "지원자 중 1명을 뽑아요"}
          </p>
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
            {/* 룰렛 바퀴 */}
            <div className="flex flex-col items-center">
              <div className="relative mt-3 h-[264px] w-[264px] sm:h-[288px] sm:w-[288px]">
                <div
                  aria-hidden
                  className="absolute left-1/2 top-[-8px] z-10 h-0 w-0 -translate-x-1/2 border-l-[15px] border-r-[15px] border-t-[26px] border-l-transparent border-r-transparent border-t-ink"
                />
                <div
                  className="h-full w-full rounded-full border-[6px] border-white shadow-lg"
                  style={{
                    background: wheelBackground,
                    transform: `rotate(${rotation}deg)`,
                    transition:
                      phase === "spinning"
                        ? "transform 4.2s cubic-bezier(0.16, 0.75, 0.12, 1)"
                        : undefined,
                  }}
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-line bg-white text-center shadow">
                    <span className="text-base font-extrabold leading-tight text-ink">
                      전설
                      <br />
                      룰렛
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 지원자 목록 */}
            <ul className="space-y-2">
              {pool.map((app, i) => {
                const isWinner = phase === "done" && winnerId === app.user_id;
                return (
                  <li
                    key={app.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 ${
                      isWinner
                        ? "border-emerald-400 bg-emerald-50"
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
                    {isWinner ? <Badge tone="green">🏆 당첨</Badge> : null}
                  </li>
                );
              })}
            </ul>

            {phase === "spinning" ? (
              <Alert tone="blue" className="text-center text-xl">
                룰렛이 돌아가는 중... 잠시만 기다려 주세요!
              </Alert>
            ) : null}

            {phase === "done" && log ? (
              <div className="space-y-3">
                <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-50 px-5 py-5 text-center">
                  <p className="flex items-center justify-center gap-2 text-lg font-extrabold text-emerald-800">
                    <Trophy size={24} /> 당첨자
                  </p>
                  <p className="mt-1 text-[32px] font-extrabold leading-tight text-emerald-900">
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
                  className="btn-primary min-h-[60px] text-xl"
                >
                  <RotateCw size={24} /> 룰렛 돌리기
                </button>
                <p className="text-center text-base font-semibold text-muted">
                  버튼을 누르면 지원자 {count}명 중 1명이 무작위로 정해지고 기록이 남아요.
                </p>
              </>
            ) : null}
            {phase === "done" ? (
              <p className="sr-only">
                시드 {seed}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Modal>
  );
}
