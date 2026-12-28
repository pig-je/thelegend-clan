import { CONFETTI_COLORS } from "./audio";

/** 당첨 축하 콘페티 폭죽 (모달 오버레이) */
export function Confetti() {
  return (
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
  );
}
