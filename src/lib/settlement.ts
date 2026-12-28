export interface SettlementCalculation {
  salePrice: number;
  feeRate: number;
  feeAmount: number;
  distributable: number;
  participantCount: number;
  perPerson: number;
  remainder: number;
}

/**
 * 공제액 = floor(판매가 × 공제율 / 100)
 * 분배 대상액 = 판매가 - 공제액
 * 1인당 배당금 = floor(분배 대상액 / 참석 인원)
 * 자투리 = 분배 대상액 - (1인당 배당금 × 참석 인원) → 혈맹비 귀속
 */
export function calculateSettlement(
  salePrice: number,
  feeRate: number,
  participantCount: number
): SettlementCalculation {
  const price = Math.max(0, Math.floor(Number.isFinite(salePrice) ? salePrice : 0));
  const rate = Math.max(0, Number.isFinite(feeRate) ? feeRate : 0);
  const count = Math.max(0, Math.floor(Number.isFinite(participantCount) ? participantCount : 0));
  const feeAmount = Math.floor((price * rate) / 100);
  const distributable = price - feeAmount;
  const perPerson = count > 0 ? Math.floor(distributable / count) : 0;
  const remainder = count > 0 ? distributable - perPerson * count : distributable;
  return {
    salePrice: price,
    feeRate: rate,
    feeAmount,
    distributable,
    participantCount: count,
    perPerson,
    remainder,
  };
}

/** 아데나 숫자 포맷: 12,000,000 */
export function formatAdena(amount: number): string {
  const n = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${n.toLocaleString("ko-KR")} 아데나`;
}

export function formatNumber(amount: number): string {
  const n = Math.round(Number.isFinite(amount) ? amount : 0);
  return n.toLocaleString("ko-KR");
}
