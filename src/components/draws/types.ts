import type { ItemApplication } from "@/lib/types";

export interface DrawStageProps {
  /** 모달을 연 순간 고정된 지원자 목록 (접수 순서) */
  pool: ItemApplication[];
  memberName: (id: string | null | undefined) => string;
  /** generateSeed()로 만든 8자리 16진수 시드 */
  seed: string;
  /** pickIndexFromSeed(seed, pool.length) — 이번 뽑기의 유일한 당첨 인덱스 */
  winnerIndex: number;
  /** 애니메이션이 끝나 결과가 기록된 뒤 true */
  done: boolean;
  /** 음소거면 null, 아니면 AudioContext 반환 */
  getAudio: () => AudioContext | null;
  /** 축하 연출이 끝나면 한 번 호출해 결과를 기록합니다. */
  onComplete: (seed: string) => void;
}
