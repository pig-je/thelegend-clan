"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  Gift,
  Home,
  Info,
  LogIn,
  RotateCcw,
  Shield,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import { useClan } from "./ClanProvider";
import { RoleToggle } from "./RoleToggle";

const NAV_ITEMS = [
  { href: "/", label: "홈", icon: Home },
  { href: "/attendance", label: "출석", icon: CalendarCheck },
  { href: "/items", label: "지원·룰렛", icon: Gift },
  { href: "/settlement", label: "정산", icon: Wallet },
  { href: "/members", label: "혈원", icon: Users },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { currentUser, resetDemo } = useClan();

  const handleReset = () => {
    if (window.confirm("데모 데이터를 처음 상태로 되돌릴까요? 지금까지 누른 출석·지원·정산이 사라져요.")) {
      resetDemo();
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      {/* 데스크톱 왼쪽 사이드바 */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-line px-6 py-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand text-white">
            <Shield size={28} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-xl font-extrabold leading-tight text-ink">전설 혈맹</p>
            <p className="text-base font-semibold text-muted">혈맹 관리</p>
          </div>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-5" aria-label="주요 메뉴">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[56px] items-center gap-3 rounded-2xl px-4 text-lg font-bold transition-colors ${
                  active ? "bg-tint text-brand" : "text-body hover:bg-canvas"
                }`}
              >
                {active ? (
                  <span className="absolute left-0 top-1/2 h-8 w-1.5 -translate-y-1/2 rounded-r-full bg-brand" />
                ) : null}
                <Icon size={24} strokeWidth={2.4} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-line p-4">
          <div className="rounded-2xl bg-canvas p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-lg font-extrabold text-ink">{currentUser.char_name}</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-base font-extrabold text-brand">
                <Star size={16} fill="currentColor" /> {currentUser.points}점
              </span>
            </div>
            <p className="mt-1 text-base font-semibold text-muted">보기 모드를 바꿔 미리 볼 수 있어요</p>
            <RoleToggle size="large" className="mt-3 w-full" />
          </div>
          <Link
            href="/login"
            className="flex min-h-[48px] items-center gap-2 rounded-2xl px-3 text-base font-bold text-body hover:bg-canvas"
          >
            <LogIn size={20} /> 로그인 화면 보기
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className="flex min-h-[48px] w-full items-center gap-2 rounded-2xl px-3 text-base font-bold text-body hover:bg-canvas"
          >
            <RotateCcw size={20} /> 데모 초기화
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* 데모 안내 배너 */}
        <div className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-base font-bold text-amber-900">
          <Info size={18} className="shrink-0" />
          데모 데이터 미리보기 · Supabase 연결 전
        </div>

        {/* 상단 바 */}
        <header className="border-b border-line bg-white">
          <div className="flex flex-col gap-2 px-4 py-3 lg:h-[72px] lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:px-8 lg:py-0">
            <div className="flex items-center justify-between gap-2">
              <Link href="/" className="flex items-center gap-2 text-xl font-extrabold text-ink lg:hidden">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
                  <Shield size={24} strokeWidth={2.5} />
                </span>
                전설 혈맹
              </Link>
              <p className="hidden text-xl font-extrabold text-ink lg:block">
                {currentUser.char_name}님, 반가워요!
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-tint px-3.5 py-1.5 text-lg font-extrabold text-brand lg:hidden">
                <Star size={18} fill="currentColor" /> {currentUser.points}점
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-muted">보기 모드</span>
                <RoleToggle />
              </div>
              <span className="hidden items-center gap-1.5 rounded-full border border-blue-200 bg-tint px-4 py-2 text-lg font-extrabold text-brand lg:inline-flex">
                <Star size={18} fill="currentColor" /> {currentUser.points}점
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl px-4 pb-32 pt-5 lg:max-w-4xl lg:px-8 lg:pb-16">
          {children}
        </main>
      </div>

      {/* 모바일 하단 5탭 바 */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="하단 메뉴"
      >
        <div className="grid h-[76px] grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 ${
                  active ? "text-brand" : "text-slate-500"
                }`}
              >
                {active ? (
                  <span className="absolute top-0 h-1 w-10 rounded-b-full bg-brand" />
                ) : null}
                <Icon size={26} strokeWidth={active ? 2.6 : 2.1} />
                <span className="text-[13px] font-bold leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
