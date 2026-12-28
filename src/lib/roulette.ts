/**
 * 룰렛 추첨은 crypto 난수로 만든 8자리 16진수 시드로 결정합니다.
 * 당첨자 = (시드 16진수 값) % 지원자 수 (지원자 순서는 접수 순서 고정).
 * 같은 시드 + 같은 지원자 목록이면 언제나 같은 결과가 나옵니다.
 */
export function generateSeed(): string {
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0].toString(16).toUpperCase().padStart(8, "0");
  }
  const fallback = Math.floor(Math.random() * 0xffffffff) >>> 0;
  return fallback.toString(16).toUpperCase().padStart(8, "0");
}

export function pickIndexFromSeed(seed: string, candidateCount: number): number {
  if (candidateCount <= 0) return -1;
  const value = parseInt(seed, 16);
  if (!Number.isFinite(value)) return 0;
  return (value >>> 0) % candidateCount;
}

export function isValidSeed(seed: string): boolean {
  return /^[0-9A-F]{8}$/.test(seed);
}

/** 룰렛 조각 색상 (지원자 순서대로 반복) */
export const WHEEL_COLORS = [
  "#2563eb",
  "#0ea5e9",
  "#6366f1",
  "#14b8a6",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#22c55e",
];

export function wheelColor(index: number): string {
  return WHEEL_COLORS[index % WHEEL_COLORS.length];
}
