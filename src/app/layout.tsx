import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ClanProvider } from "@/components/ClanProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "전설 혈맹 관리",
  description: "리니지 클래식 전설 혈맹 — 출석 점수, 아이템 지원·룰렛, 보스탐 정산, 혈원 현황",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <ClanProvider>{children}</ClanProvider>
      </body>
    </html>
  );
}
