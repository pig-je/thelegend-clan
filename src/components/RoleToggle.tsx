"use client";

import { useClan } from "./ClanProvider";

export function RoleToggle({
  size = "compact",
  className = "",
}: {
  size?: "compact" | "large";
  className?: string;
}) {
  const { viewMode, setViewMode } = useClan();
  const base =
    size === "large"
      ? "grid grid-cols-2 gap-2 rounded-2xl border-2 border-line bg-white p-2"
      : "inline-flex rounded-2xl border-2 border-line bg-white p-1";
  const btn =
    size === "large"
      ? "min-h-[56px] rounded-xl px-3 text-lg font-extrabold transition-colors"
      : "min-h-[44px] rounded-xl px-3.5 text-base font-bold transition-colors";

  return (
    <div className={`${base} ${className}`} role="group" aria-label="보기 모드 선택">
      <button
        type="button"
        onClick={() => setViewMode("member")}
        aria-pressed={viewMode === "member"}
        className={`${btn} ${
          viewMode === "member" ? "bg-brand text-white shadow-sm" : "text-body hover:bg-canvas"
        }`}
      >
        {size === "large" ? "혈원 보기" : "혈원"}
      </button>
      <button
        type="button"
        onClick={() => setViewMode("admin")}
        aria-pressed={viewMode === "admin"}
        className={`${btn} ${
          viewMode === "admin" ? "bg-brand text-white shadow-sm" : "text-body hover:bg-canvas"
        }`}
      >
        {size === "large" ? "관리자 보기" : "관리자"}
      </button>
    </div>
  );
}
