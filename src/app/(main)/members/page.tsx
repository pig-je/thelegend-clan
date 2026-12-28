"use client";

import { useMemo, useState } from "react";
import { ChevronRight, PencilLine, Search, ShieldCheck, Sparkles, Swords } from "lucide-react";
import { useClan } from "@/components/ClanProvider";
import { Alert, Badge, Card, InfoLine, Modal, PageTitle, type Tone } from "@/components/ui";
import { formatDateTime } from "@/lib/date";
import { CLASS_STYLE, ROLE_LABEL } from "@/lib/labels";
import { CLASSES, type ClassName, type Member } from "@/lib/types";

type ClassFilter = "전체" | ClassName;

const FILTERS: ClassFilter[] = ["전체", ...CLASSES];

const LEVEL_BANDS: { label: string; min: number; max: number }[] = [
  { label: "40대 이하", min: 0, max: 49 },
  { label: "50대", min: 50, max: 59 },
  { label: "60대", min: 60, max: 69 },
  { label: "70대 이상", min: 70, max: 999 },
];

export default function MembersPage() {
  const { state, currentUser, changeNickname, getMember } = useClan();
  const [filter, setFilter] = useState<ClassFilter>("전체");
  const [query, setQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [nicknameInput, setNicknameInput] = useState("");
  const [modalBanner, setModalBanner] = useState<{ tone: Tone; text: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.members
      .filter((m) => (filter === "전체" ? true : m.class_name === filter))
      .filter((m) => {
        if (!q) return true;
        return (
          m.char_name.toLowerCase().includes(q) ||
          m.login_id.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.id === currentUser.id) return -1;
        if (b.id === currentUser.id) return 1;
        if (a.is_alt !== b.is_alt) return a.is_alt ? 1 : -1;
        return b.level - a.level;
      });
  }, [state.members, filter, query, currentUser.id]);

  const bandCounts = useMemo(
    () =>
      LEVEL_BANDS.map((band) => ({
        ...band,
        count: state.members.filter((m) => m.level >= band.min && m.level <= band.max).length,
      })),
    [state.members]
  );
  const maxBandCount = Math.max(1, ...bandCounts.map((b) => b.count));

  const myHistory = useMemo(
    () =>
      state.nicknameHistory
        .filter((h) => h.user_id === currentUser.id)
        .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime()),
    [state.nicknameHistory, currentUser.id]
  );

  const openProfile = () => {
    setNicknameInput("");
    setModalBanner(null);
    setProfileOpen(true);
  };

  const handleChangeNickname = () => {
    const result = changeNickname(nicknameInput);
    setModalBanner({ tone: result.ok ? "green" : "red", text: result.ok ? `✅ ${result.message}` : result.message });
    if (result.ok) setNicknameInput("");
  };

  const fullUuid = currentUser.id;

  return (
    <div className="space-y-5">
      <PageTitle title="혈원" subtitle="전설 혈맹 혈원 현황이에요." />

      {/* 내 프로필 요약 */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white ${CLASS_STYLE[currentUser.class_name].ring}`}
            >
              {currentUser.char_name.slice(0, 1)}
            </span>
            <div>
              <p className="text-2xl font-extrabold leading-tight text-ink">{currentUser.char_name}</p>
              <p className="text-[16px] font-semibold text-body">
                {currentUser.class_name} · Lv.{currentUser.level} · 보유 {currentUser.points}점
              </p>
            </div>
          </div>
          <button type="button" onClick={openProfile} className="btn-secondary sm:w-auto sm:px-6">
            <PencilLine size={22} /> 내 프로필 · 닉네임 변경
          </button>
        </div>
      </Card>

      {/* 레벨 분포 */}
      <Card>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-ink">레벨 분포</h2>
          <Badge tone="blue">전체 {state.members.length}명 (부캐 포함)</Badge>
        </div>
        <div className="mt-4 space-y-3">
          {bandCounts.map((band) => (
            <div key={band.label} className="flex items-center gap-3">
              <span className="w-[88px] shrink-0 text-[16px] font-bold text-body">{band.label}</span>
              <div className="h-5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: `${Math.round((band.count / maxBandCount) * 100)}%` }}
                />
              </div>
              <span className="w-[48px] shrink-0 text-right text-[16px] font-extrabold text-ink">
                {band.count}명
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* 검색 · 클래스 필터 */}
      <div className="space-y-3">
        <div className="relative">
          <Search size={24} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="닉네임으로 검색"
            aria-label="혈원 닉네임 검색"
            className="field pl-12"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                aria-pressed={active}
                className={`min-h-[48px] rounded-full border-2 px-5 text-[16px] font-bold transition-colors ${
                  active
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-white text-body hover:bg-tint"
                }`}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {/* 혈원 목록 */}
      {filtered.length === 0 ? (
        <Alert tone="slate">찾는 혈원이 없어요. 검색어나 클래스를 바꿔 보세요.</Alert>
      ) : (
        <div className="space-y-4">
          {filtered.map((m) => {
            const classStyle = CLASS_STYLE[m.class_name];
            const mainChar = m.main_user_id ? getMember(m.main_user_id) : undefined;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMember(m)}
                className="w-full rounded-3xl border-2 border-line bg-white p-5 text-left shadow-sm transition-colors hover:border-brand hover:bg-tint/40 active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white ${classStyle.ring}`}
                  >
                    {m.char_name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xl font-extrabold leading-tight text-ink">{m.char_name}</p>
                      {m.id === currentUser.id ? <Badge tone="blue">나</Badge> : null}
                      {m.is_alt ? <Badge tone="slate">부캐</Badge> : null}
                      {m.role !== "member" ? (
                        <Badge tone="amber">
                          <ShieldCheck size={16} /> {ROLE_LABEL[m.role]}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[16px] font-semibold text-body">
                      <span className={`rounded-full px-2.5 py-0.5 text-base font-bold ${classStyle.bg} ${classStyle.text}`}>
                        {m.class_name}
                      </span>
                      <span className="font-extrabold text-ink">Lv.{m.level}</span>
                      <span>· 보유 {m.points}점</span>
                    </p>
                    {m.is_alt ? (
                      <p className="mt-0.5 text-base font-semibold text-muted">
                        본캐: {mainChar ? mainChar.char_name : "알 수 없음"}
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-[15px] font-bold text-muted">
                      장비 {m.gear.length}개 · 주요 스킬 {m.skills.length}개 · 눌러서 상세 보기
                    </p>
                  </div>
                  <ChevronRight size={26} className="shrink-0 text-muted" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 혈원 상세 모달 (레벨 · 장비 · 주요 스킬) */}
      <Modal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember ? `${selectedMember.char_name} 상세 정보` : "혈원 상세 정보"}
      >
        {selectedMember ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-4">
              <span
                className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white ${CLASS_STYLE[selectedMember.class_name].ring}`}
              >
                {selectedMember.char_name.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-2xl font-extrabold text-ink">{selectedMember.char_name}</p>
                  {selectedMember.is_alt ? <Badge tone="slate">부캐</Badge> : null}
                  {selectedMember.role !== "member" ? (
                    <Badge tone="amber">{ROLE_LABEL[selectedMember.role]}</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-lg font-bold text-body">
                  {selectedMember.class_name} · <span className="text-brand">Lv.{selectedMember.level}</span> · {selectedMember.points}점
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-canvas px-4 py-2">
              <InfoLine label="레벨">Lv.{selectedMember.level}</InfoLine>
              <InfoLine label="클래스">{selectedMember.class_name}</InfoLine>
              <InfoLine label="보유 점수">{selectedMember.points}점</InfoLine>
              <InfoLine label="디스코드">
                {selectedMember.discord_id
                  ? `연동됨 (${selectedMember.discord_nick ?? selectedMember.char_name})`
                  : "미연동"}
              </InfoLine>
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-xl font-extrabold text-ink">
                <Swords size={22} className="text-brand" /> 장비 목록 ({selectedMember.gear.length}개)
              </h3>
              {selectedMember.gear.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-canvas px-4 py-3 text-[16px] font-semibold text-muted">
                  등록된 장비가 없어요.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {selectedMember.gear.map((item) => (
                    <li
                      key={item}
                      className="rounded-2xl border-2 border-line bg-white px-4 py-3 text-lg font-bold text-ink"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-xl font-extrabold text-ink">
                <Sparkles size={22} className="text-amber-600" /> 주요 스킬 ({selectedMember.skills.length}개)
              </h3>
              {selectedMember.skills.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-canvas px-4 py-3 text-[16px] font-semibold text-muted">
                  등록된 주요 스킬이 없어요.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {selectedMember.skills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-2xl border-2 border-blue-200 bg-tint px-4 py-3 text-lg font-bold text-blue-900"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {selectedMember.id === currentUser.id ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedMember(null);
                  openProfile();
                }}
                className="btn-secondary"
              >
                <PencilLine size={22} /> 내 프로필 · 닉네임 변경
              </button>
            ) : null}
          </div>
        ) : null}
      </Modal>

      {/* 내 프로필 & 닉네임 변경 모달 */}
      <Modal open={profileOpen} onClose={() => setProfileOpen(false)} title="내 프로필 & 닉네임 변경">
        <div className="space-y-4">
          {modalBanner ? <Alert tone={modalBanner.tone}>{modalBanner.text}</Alert> : null}

          <div className="rounded-2xl bg-canvas px-4 py-2">
            <InfoLine label="캐릭터 닉네임">{currentUser.char_name}</InfoLine>
            <InfoLine label="클래스 · 레벨">
              {currentUser.class_name} · Lv.{currentUser.level}
            </InfoLine>
            <InfoLine label="보유 점수">{currentUser.points}점</InfoLine>
            <InfoLine label="디스코드">
              {currentUser.discord_id ? `연동됨 (${currentUser.discord_nick ?? currentUser.char_name})` : "미연동"}
            </InfoLine>
            <InfoLine label="고유번호 (UUID)">
              <span className="break-all font-mono text-base font-semibold">{fullUuid}</span>
            </InfoLine>
          </div>

          <p className="rounded-2xl border-2 border-blue-200 bg-tint px-4 py-3 text-[16px] font-bold text-blue-900">
            닉네임을 바꿔도 점수·참석·분배금·장비 기록은 고유번호(UUID)에 그대로 이어져요.
          </p>

          <div>
            <label htmlFor="new-nickname" className="mb-1.5 block text-[16px] font-bold text-body">
              새 닉네임
            </label>
            <input
              id="new-nickname"
              type="text"
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="2~12글자, 공백 없이"
              className="field"
              maxLength={12}
            />
            <button
              type="button"
              onClick={handleChangeNickname}
              disabled={nicknameInput.trim().length < 2}
              className="btn-primary mt-3"
            >
              <PencilLine size={22} /> 닉네임 바꾸기
            </button>
          </div>

          <div>
            <h3 className="text-lg font-extrabold text-ink">닉네임 변경 이력</h3>
            {myHistory.length === 0 ? (
              <p className="mt-1 text-[16px] font-semibold text-muted">아직 바꾼 기록이 없어요.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {myHistory.map((h) => (
                  <li
                    key={h.id}
                    className="rounded-2xl border-2 border-line bg-white px-4 py-3 text-[16px] font-semibold text-body"
                  >
                    <p className="font-extrabold text-ink">
                      {h.old_name} → {h.new_name}
                    </p>
                    <p className="text-base text-muted">{formatDateTime(h.changed_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
