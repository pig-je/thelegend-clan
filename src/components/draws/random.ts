/**
 * 시드 문자열로부터 결정론적 난수열을 만듭니다 (mulberry32).
 * 같은 시드 + 같은 입력이면 항상 같은 애니메이션/탈락 순서가 나옵니다.
 * (당첨자 자체는 lib/roulette의 pickIndexFromSeed가 단독으로 결정합니다.)
 */
export function mulberry32(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
