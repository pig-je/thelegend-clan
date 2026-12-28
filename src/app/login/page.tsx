"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, KeyRound, LogIn, Shield, UserPlus } from "lucide-react";
import { Alert, Card, Modal, type Tone } from "@/components/ui";

type Mode = "login" | "signup";
type FindTab = "id" | "password";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [banner, setBanner] = useState<{ tone: Tone; text: string } | null>(null);

  // 로그인
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");

  // 회원가입
  const [signupId, setSignupId] = useState("");
  const [signupPw, setSignupPw] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupChar, setSignupChar] = useState("");

  // 아이디 찾기 / 비밀번호 재설정
  const [findOpen, setFindOpen] = useState(false);
  const [findTab, setFindTab] = useState<FindTab>("id");
  const [findEmail, setFindEmail] = useState("");
  const [findId, setFindId] = useState("");
  const [findResult, setFindResult] = useState<string | null>(null);

  const handleLogin = () => {
    if (!loginId.trim() || !password.trim()) {
      setBanner({ tone: "red", text: "아이디와 비밀번호를 모두 넣어 주세요." });
      return;
    }
    setBanner(null);
    router.push("/");
  };

  const handleSignup = () => {
    if (!signupId.trim() || !signupPw.trim() || !signupEmail.trim() || !signupChar.trim()) {
      setBanner({ tone: "red", text: "아이디·비밀번호·이메일·캐릭터 닉네임을 모두 넣어 주세요." });
      return;
    }
    if (!signupEmail.includes("@")) {
      setBanner({ tone: "red", text: "이메일 주소 형식을 확인해 주세요." });
      return;
    }
    if (signupPw.length < 6) {
      setBanner({ tone: "red", text: "비밀번호는 6글자 이상으로 정해 주세요." });
      return;
    }
    setBanner({
      tone: "green",
      text: "✅ 가입 신청 완료! (데모 미리보기예요 — Supabase 연결 후 실제 계정이 만들어져요)",
    });
    setLoginId(signupId);
    setSignupId("");
    setSignupPw("");
    setSignupEmail("");
    setSignupChar("");
    setMode("login");
  };

  const openFind = (tab: FindTab = "id") => {
    setFindEmail("");
    setFindId("");
    setFindResult(null);
    setFindTab(tab);
    setFindOpen(true);
  };

  const handleFind = () => {
    if (!findEmail.trim() || !findEmail.includes("@")) {
      setFindResult("이메일 주소를 정확히 넣어 주세요.");
      return;
    }
    if (findTab === "id") {
      setFindResult("등록된 이메일이라면 가입 아이디를 안내 메일로 보내드려요. (데모 미리보기)");
    } else {
      if (!findId.trim()) {
        setFindResult("아이디도 함께 넣어 주세요.");
        return;
      }
      setFindResult("30분 동안 쓸 수 있는 비밀번호 재설정 링크를 이메일로 보내드려요. (데모 미리보기)");
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center bg-canvas px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-brand text-white shadow-sm">
            <Shield size={36} strokeWidth={2.5} />
          </div>
          <h1 className="mt-3 text-3xl font-extrabold text-ink">전설 혈맹 관리</h1>
          <p className="mt-1 text-[17px] font-semibold text-body">
            출석 점수 · 지원·룰렛 · 정산을 한 곳에서
          </p>
        </div>

        <Card>
          <div className="mb-4 grid grid-cols-2 gap-2" role="tablist" aria-label="로그인 또는 회원가입">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => {
                setMode("login");
                setBanner(null);
              }}
              className={`min-h-[56px] rounded-2xl border-2 text-lg font-extrabold transition-colors ${
                mode === "login" ? "border-brand bg-brand text-white" : "border-line bg-white text-body"
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setBanner(null);
              }}
              className={`min-h-[56px] rounded-2xl border-2 text-lg font-extrabold transition-colors ${
                mode === "signup" ? "border-brand bg-brand text-white" : "border-line bg-white text-body"
              }`}
            >
              회원가입
            </button>
          </div>

          {banner ? (
            <Alert tone={banner.tone} className="mb-4">
              {banner.text}
            </Alert>
          ) : null}

          {mode === "login" ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="login-id" className="mb-1.5 block text-[16px] font-bold text-body">
                  아이디
                </label>
                <input
                  id="login-id"
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  autoComplete="username"
                  className="field"
                  placeholder="아이디를 입력해 주세요"
                />
              </div>
              <div>
                <label htmlFor="login-pw" className="mb-1.5 block text-[16px] font-bold text-body">
                  비밀번호
                </label>
                <input
                  id="login-pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="field"
                  placeholder="비밀번호를 입력해 주세요"
                />
              </div>
              <button type="button" onClick={handleLogin} className="btn-primary min-h-[58px] text-xl">
                <LogIn size={24} /> 로그인
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => openFind("id")} className="btn-ghost border-2 border-line bg-white">
                  아이디 찾기
                </button>
                <button
                  type="button"
                  onClick={() => openFind("password")}
                  className="btn-ghost border-2 border-line bg-white"
                >
                  비밀번호 재설정
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="signup-id" className="mb-1.5 block text-[16px] font-bold text-body">
                  아이디
                </label>
                <input
                  id="signup-id"
                  type="text"
                  value={signupId}
                  onChange={(e) => setSignupId(e.target.value)}
                  autoComplete="username"
                  className="field"
                  placeholder="영문·숫자 아이디"
                />
              </div>
              <div>
                <label htmlFor="signup-pw" className="mb-1.5 block text-[16px] font-bold text-body">
                  비밀번호
                </label>
                <input
                  id="signup-pw"
                  type="password"
                  value={signupPw}
                  onChange={(e) => setSignupPw(e.target.value)}
                  autoComplete="new-password"
                  className="field"
                  placeholder="6글자 이상"
                />
              </div>
              <div>
                <label htmlFor="signup-email" className="mb-1.5 block text-[16px] font-bold text-body">
                  이메일 (아이디·비밀번호 찾기용)
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  autoComplete="email"
                  className="field"
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label htmlFor="signup-char" className="mb-1.5 block text-[16px] font-bold text-body">
                  캐릭터 닉네임
                </label>
                <input
                  id="signup-char"
                  type="text"
                  value={signupChar}
                  onChange={(e) => setSignupChar(e.target.value)}
                  className="field"
                  placeholder="게임 캐릭터 이름"
                />
              </div>
              <button type="button" onClick={handleSignup} className="btn-primary min-h-[58px] text-xl">
                <UserPlus size={24} /> 가입하기
              </button>
            </div>
          )}
        </Card>

        <Link href="/" className="btn-secondary mt-4 bg-white">
          <ArrowLeft size={22} /> 데모로 둘러보기 (혈맹 페이지로)
        </Link>

        <p className="mt-5 text-center text-base font-semibold text-muted">
          데모 데이터 미리보기 · Supabase 연결 전
        </p>
      </div>

      {/* 아이디 찾기 · 비밀번호 재설정 모달 */}
      <Modal open={findOpen} onClose={() => setFindOpen(false)} title="계정 찾기">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setFindTab("id");
                setFindResult(null);
              }}
              className={`min-h-[52px] rounded-2xl border-2 text-base font-extrabold ${
                findTab === "id" ? "border-brand bg-tint text-brand" : "border-line bg-white text-body"
              }`}
            >
              아이디 찾기
            </button>
            <button
              type="button"
              onClick={() => {
                setFindTab("password");
                setFindResult(null);
              }}
              className={`min-h-[52px] rounded-2xl border-2 text-base font-extrabold ${
                findTab === "password" ? "border-brand bg-tint text-brand" : "border-line bg-white text-body"
              }`}
            >
              비밀번호 재설정
            </button>
          </div>

          {findTab === "password" ? (
            <div>
              <label htmlFor="find-id" className="mb-1.5 block text-[16px] font-bold text-body">
                아이디
              </label>
              <input
                id="find-id"
                type="text"
                value={findId}
                onChange={(e) => setFindId(e.target.value)}
                className="field"
                placeholder="가입한 아이디"
              />
            </div>
          ) : null}

          <div>
            <label htmlFor="find-email" className="mb-1.5 block text-[16px] font-bold text-body">
              가입한 이메일
            </label>
            <input
              id="find-email"
              type="email"
              value={findEmail}
              onChange={(e) => setFindEmail(e.target.value)}
              className="field"
              placeholder="name@example.com"
            />
          </div>

          {findResult ? <Alert tone="blue">{findResult}</Alert> : null}

          <button type="button" onClick={handleFind} className="btn-primary">
            <KeyRound size={22} />
            {findTab === "id" ? "아이디 안내 메일 받기" : "재설정 링크 받기"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
