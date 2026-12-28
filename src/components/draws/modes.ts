export type DrawMode = "wheel" | "race" | "ladder" | "survival";

export interface DrawModeMeta {
  id: DrawMode;
  emoji: string;
  name: string;
  tagline: string;
  description: string;
  cta: string;
  hint: string;
  resultWord: string;
}

export const DRAW_MODES: DrawModeMeta[] = [
  {
    id: "wheel",
    emoji: "🎡",
    name: "돌림판",
    tagline: "6.8초 서스펜스",
    description: "빙글빙글 3단계 감속 돌림판! 바늘 아래 이름이 바뀌며 아슬아슬하게 멈춰요.",
    cta: "두근두근 룰렛 돌리기!",
    hint: "약 6.8초 동안 돌아가며 소리와 함께 멈춰요.",
    resultWord: "룰렛",
  },
  {
    id: "race",
    emoji: "🏁",
    name: "경마·달리기",
    tagline: "7.5초 질주",
    description: "지원자들이 트랙을 질주해요! 앞서거니 뒤서거니 초접전 끝에 결승선을 가장 먼저 통과한 1명!",
    cta: "🏁 경마 출발!",
    hint: "약 7.5초 동안 레이스가 펼쳐져요.",
    resultWord: "경마",
  },
  {
    id: "ladder",
    emoji: "🪜",
    name: "사다리타기",
    tagline: "6.5초 추적",
    description: "🏆 당첨 칸에서 거꾸로 사다리를 타고 올라가요! 꼭대기에 닿는 이름이 당첨!",
    cta: "🪜 사다리 타기!",
    hint: "약 6.5초 동안 당첨 자리를 따라 올라가요.",
    resultWord: "사다리타기",
  },
  {
    id: "survival",
    emoji: "💣",
    name: "서바이벌 탈락전",
    tagline: "6~8초 생존",
    description: "폭탄이 옮겨 다니며 한 명씩 탈락! 최후의 2인 대결 끝에 마지막 1인이 당첨!",
    cta: "💣 서바이벌 시작!",
    hint: "인원수에 따라 약 6~8초 동안 진행돼요.",
    resultWord: "서바이벌",
  },
];

export function getModeMeta(id: DrawMode): DrawModeMeta {
  return DRAW_MODES.find((m) => m.id === id) ?? DRAW_MODES[0];
}
