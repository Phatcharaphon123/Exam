"use client";

import type { ButtonHTMLAttributes, CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Dataset, GameSession, Progress, Question, StudyMode, SubjectFilter, Topic, YearFilter,
} from "@/lib/types";
import { loadProgress, mergeProgress, saveProgress, toDateKey } from "@/lib/storage";
import { burstEmoji, sfx, shuffle } from "@/lib/fx";
import { loadDataset } from "@/lib/data";

// ---------- ค่าคงที่ของเกม ----------
const TOPIC_COLORS = ["#7c4dff", "#ff5c93", "#ff9f1c", "#22c55e", "#26a0ff", "#ef4444", "#14b8a6", "#a855f7"];
const TOPIC_EMOJI = ["🔢", "💯", "🧮", "🚴", "🧪", "📊", "🎲", "📋", "⚖️", "⭕", "📍", "🧩", "🔣", "🔍", "📖", "🔀", "🔗", "✍️", "🧠", "📝", "📚", "💬", "🧩", "📰", "🏛️", "🤝", "📜", "⚖️", "💸", "🚫", "🌟"];
const LEVEL_NAMES = ["มือใหม่", "เด็กฝึกงาน", "นักคิด", "นักวิเคราะห์", "จอมเดาใจโจทย์", "เซียนตรรกะ", "ปรมาจารย์", "ตำนาน ก.พ."];
const CHOICE_LETTERS = "กขคง";
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const XP_PER_LEVEL = 150;
const SECONDS_PER_QUESTION = 45;
const DAY_MS = 864e5;

const topicColor = (topicId: number) => TOPIC_COLORS[(topicId - 1) % TOPIC_COLORS.length];
const withColorVar = (color: string) => ({ "--c": color }) as CSSProperties;

// ---------- คลาส Tailwind ที่ใช้ซ้ำ ----------
const ROUND_BTN = "size-10 rounded-full bg-white text-[18px] shadow-chunk";
const PRESS = "active:translate-y-[3px] active:shadow-none";
const PILL = "rounded-full bg-white/25 px-3 py-[3px] text-[15px] font-bold";
const ROW = "flex flex-wrap items-center gap-2.5";
const BTN = `block w-full mt-3 p-3.5 rounded-[18px] text-[18px] font-extrabold ${PRESS}`;
const BTN_VARIANT = {
  main: "bg-pur text-white shadow-[0_5px_0_#4d2bc2]",
  alt: "bg-white text-pur border-2 border-[#d8cdf7] shadow-[0_5px_0_#d8cdf7]",
  good: "bg-grn text-white shadow-[0_5px_0_#15803d]",
  danger: "bg-red text-white shadow-[0_5px_0_#b91c1c]",
} as const;
const OPTION = `flex w-full items-start gap-2.5 mb-[9px] rounded-2xl border-[3px] px-3 py-2.5 text-left ${PRESS}`;
const OPTION_STATE = {
  idle: "bg-white border-[#e3dcf5] shadow-[0_4px_0_#e3dcf5]",
  correct: "bg-[#dcfce7] border-grn shadow-[0_4px_0_var(--color-grn)]",
  wrong: "bg-[#fee2e2] border-red shadow-[0_4px_0_var(--color-red)] animate-shake",
} as const;

function Btn({ variant = "main", ...props }: { variant?: keyof typeof BTN_VARIANT } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${BTN} ${BTN_VARIANT[variant]}`} />;
}

function ProgressBar({ percent, trackClass, fillClass, heightClass = "h-3" }: {
  percent: number; trackClass: string; fillClass: string; heightClass?: string;
}) {
  return (
    <div className={`${heightClass} overflow-hidden rounded-[9px] ${trackClass}`}>
      <i className={`block h-full rounded-[9px] transition-[width] duration-[400ms] ${fillClass}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

function Segmented<V extends string | number>({ items, value, onChange, className }: {
  items: [V, string][];
  value: V;
  onChange: (value: V) => void;
  className: string;
}) {
  return (
    <div className={`flex bg-white p-1 shadow-chunk ${className}`}>
      {items.map(([itemValue, label]) => (
        <button
          key={String(itemValue)}
          onClick={() => onChange(itemValue)}
          className={`flex-1 rounded-full px-0.5 py-2 text-[15px] font-extrabold ${value === itemValue ? "bg-pur text-white" : "bg-transparent"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

type ScreenName = "home" | "play" | "result";
type PracticeType = "quiz" | "card";

interface RoundResult {
  correctCount: number;
  total: number;
  stars: number;
  xpGained: number;
  maxCombo: number;
  isDead: boolean;
  wrongIds: number[];
}

export default function GameApp() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loadError, setLoadError] = useState("");

  const [yearFilter, setYearFilter] = useState<YearFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>("th");
  const [practiceType, setPracticeType] = useState<PracticeType>("quiz");

  const [screen, setScreen] = useState<ScreenName>("home");
  const [game, setGame] = useState<GameSession | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_QUESTION);
  const importInputRef = useRef<HTMLInputElement>(null);

  // ---------- โหลดข้อมูล + ความคืบหน้า ----------
  useEffect(() => {
    loadDataset()
      .then(setDataset)
      .catch(() => setLoadError("โหลดข้อสอบไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง"));
    setProgress(loadProgress());
  }, []);

  const topicById = useMemo(() => {
    const map: Record<number, Topic> = {};
    dataset?.topics.forEach((topic) => (map[topic.id] = topic));
    return map;
  }, [dataset]);
  const questionById = useMemo(() => {
    const map: Record<number, Question> = {};
    dataset?.questions.forEach((question) => (map[question.id] = question));
    return map;
  }, [dataset]);
  const years = useMemo(
    () => Array.from(new Set((dataset?.questions ?? []).map((q) => q.year).filter((y) => y > 0))).sort((a, b) => a - b),
    [dataset]
  );

  const matchesYear = useCallback((q: Question) => yearFilter === "all" || q.year === yearFilter, [yearFilter]);
  const getFilteredQuestions = useCallback(
    () => (dataset ? dataset.questions.filter((q) => matchesYear(q) && (subjectFilter === "all" || topicById[q.topicId]?.subject === subjectFilter)) : []),
    [dataset, matchesYear, subjectFilter, topicById]
  );

  // ---------- บันทึกความคืบหน้า ----------
  const updateProgress = useCallback((change: (draft: Progress) => void) => {
    setProgress((prev) => {
      if (!prev) return prev;
      const next: Progress = structuredClone(prev);
      change(next);
      next.ts = Date.now();
      saveProgress(next);
      return next;
    });
  }, []);

  const yesterdayKey = () => toDateKey(new Date(Date.now() - DAY_MS));
  const currentStreak = (p: Progress) => (p.day === toDateKey() || p.day === yesterdayKey() ? p.days : 0);
  const recordAnswer = (p: Progress, isCorrect: boolean) => {
    const today = toDateKey();
    if (p.day !== today) {
      p.days = p.day === yesterdayKey() ? p.days + 1 : 1;
      p.day = today;
      p.bestDays = Math.max(p.bestDays || 0, p.days);
    }
    const entry = p.log[today] || (p.log[today] = { a: 0, c: 0 });
    entry.a++;
    if (isCorrect) entry.c++;
  };

  // ---------- เริ่มเกม ----------
  function startGame(mode: StudyMode, topicId?: number) {
    if (!dataset || !progress) return;
    let questions: Question[];
    if (mode === "topic") {
      const inTopic = shuffle(dataset.questions.filter((q) => q.topicId === topicId && matchesYear(q)));
      const total = inTopic.length;
      // เลือกข้อที่ทำถูกน้อยที่สุดก่อน
      const leastMastered = inTopic
        .sort((a, b) => (progress.ok[a.id] || 0) - (progress.ok[b.id] || 0))
        .slice(0, practiceType === "card" ? total : 10);
      questions = shuffle(leastMastered);
    } else if (mode === "mixed") questions = shuffle(getFilteredQuestions()).slice(0, 10);
    else if (mode === "lives") questions = shuffle(getFilteredQuestions());
    else if (mode === "timed") questions = shuffle(getFilteredQuestions()).slice(0, 15);
    else {
      const visibleIds = new Set(getFilteredQuestions().map((q) => q.id));
      questions = shuffle(progress.bad.map((id) => questionById[id]).filter((q) => q && visibleIds.has(q.id)));
      if (!questions.length) {
        alert("ยังไม่มีข้อที่พลาด เก่งมาก! 🎉");
        return;
      }
    }
    setGame({
      mode, topicId, questions, index: 0, correctCount: 0, combo: 0, maxCombo: 0, lives: 3, xp: 0, wrongIds: [],
      isFlashcard: mode === "topic" && practiceType === "card", pickedIndex: null, isFlipped: false,
    });
    setSecondsLeft(SECONDS_PER_QUESTION);
    setScreen("play");
    window.scrollTo(0, 0);
  }

  // ---------- ตอบข้อสอบ ----------
  function selectOption(optionIndex: number) {
    if (!game || !progress || game.pickedIndex !== null) return;
    const question = game.questions[game.index];
    const isCorrect = optionIndex === question.answerIndex;
    let nextGame: GameSession;
    if (isCorrect) {
      const combo = game.combo + 1;
      nextGame = {
        ...game, pickedIndex: optionIndex, correctCount: game.correctCount + 1, combo,
        maxCombo: Math.max(game.maxCombo, combo), xp: game.xp + 10 + Math.min(combo, 5) * 2,
      };
      sfx.ok(progress.snd);
      burstEmoji(["⭐", "✨", "🎉"]);
    } else {
      nextGame = { ...game, pickedIndex: optionIndex, combo: 0, lives: game.lives - 1, wrongIds: [...game.wrongIds, question.id] };
      sfx.no(progress.snd);
    }
    setGame(nextGame);
    updateProgress((p) => {
      if (isCorrect) {
        p.ok[question.id] = (p.ok[question.id] || 0) + 1;
        p.bad = p.bad.filter((id) => id !== question.id);
      } else {
        if (!p.bad.includes(question.id)) p.bad.push(question.id);
        p.ok[question.id] = Math.min(p.ok[question.id] || 0, 0);
      }
      recordAnswer(p, isCorrect);
      p.best = Math.max(p.best, nextGame.maxCombo);
    });
  }
  const selectOptionRef = useRef(selectOption);
  selectOptionRef.current = selectOption;

  /** โหมดแฟลชการ์ด: ให้คะแนนตัวเองว่าจำได้หรือไม่ */
  function rateCard(isKnown: boolean) {
    if (!game || !progress) return;
    const question = game.questions[game.index];
    if (isKnown) sfx.ok(progress.snd);
    else sfx.no(progress.snd);
    updateProgress((p) => {
      if (isKnown) {
        p.ok[question.id] = (p.ok[question.id] || 0) + 1;
        p.bad = p.bad.filter((id) => id !== question.id);
      } else if (!p.bad.includes(question.id)) p.bad.push(question.id);
      recordAnswer(p, isKnown);
    });
    goToNextQuestion({
      ...game,
      correctCount: game.correctCount + (isKnown ? 1 : 0),
      xp: game.xp + (isKnown ? 5 : 0),
      wrongIds: isKnown ? game.wrongIds : [...game.wrongIds, question.id],
    });
  }

  function goToNextQuestion(current: GameSession) {
    const nextIndex = current.index + 1;
    const isDead = current.mode === "lives" && current.lives <= 0;
    if (nextIndex >= current.questions.length || isDead) {
      finishGame({ ...current, index: nextIndex });
    } else {
      setGame({ ...current, index: nextIndex, pickedIndex: null, isFlipped: false });
      setSecondsLeft(SECONDS_PER_QUESTION);
      window.scrollTo(0, 0);
    }
  }

  function finishGame(current: GameSession) {
    if (!progress) return;
    const total = current.questions.length;
    const answeredCount = current.mode === "lives" ? Math.max(current.index, 1) : total;
    const accuracy = total ? current.correctCount / answeredCount : 0;
    const stars = accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : accuracy >= 0.4 ? 1 : 0;
    const xpGained = current.xp + stars * 20;
    updateProgress((p) => {
      p.xp += xpGained;
      p.played++;
    });
    sfx.win(progress.snd);
    if (stars) burstEmoji(["🎉", "⭐", "🏆", "🎊"]);
    setGame(current);
    setResult({
      correctCount: current.correctCount,
      total: current.mode === "lives" ? current.index : total,
      stars,
      xpGained,
      maxCombo: current.maxCombo,
      isDead: current.mode === "lives" && current.lives <= 0,
      wrongIds: current.wrongIds,
    });
    setScreen("result");
    window.scrollTo(0, 0);
  }

  function quitGame() {
    if (game && progress) {
      const earnedXp = game.xp;
      const hasPlayed = game.index > 0 || game.pickedIndex !== null;
      updateProgress((p) => {
        p.xp += earnedXp;
        if (hasPlayed) p.played++;
      });
    }
    goHome();
  }
  function goHome() {
    setGame(null);
    setResult(null);
    setScreen("home");
  }
  function playAgain() {
    if (game) startGame(game.mode, game.topicId);
  }
  function retryWrongQuestions() {
    if (!game || !result) return;
    setGame({
      ...game, questions: shuffle(result.wrongIds.map((id) => questionById[id])), index: 0, correctCount: 0,
      combo: 0, maxCombo: 0, lives: 3, xp: 0, wrongIds: [], mode: "review", pickedIndex: null, isFlipped: false,
    });
    setSecondsLeft(SECONDS_PER_QUESTION);
    setScreen("play");
  }

  // ---------- จับเวลา ----------
  const isTiming = screen === "play" && game?.mode === "timed" && game.pickedIndex === null;
  useEffect(() => {
    if (!isTiming) return;
    const timerId = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timerId);
  }, [isTiming, game?.index]);
  useEffect(() => {
    if (isTiming && secondsLeft <= 0) selectOptionRef.current(-1);
  }, [secondsLeft, isTiming]);

  // ---------- สำรอง/นำเข้า ----------
  function exportProgress() {
    if (!progress) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(progress)], { type: "application/json" }));
    link.download = "kpor70-progress.json";
    link.click();
  }
  function importProgress(file?: File | null) {
    if (!file || !progress) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const validIds = new Set(dataset?.questions.map((q) => q.id));
        const merged = mergeProgress(progress, JSON.parse(String(reader.result)), validIds);
        merged.ts = Date.now();
        saveProgress(merged);
        setProgress(merged);
        alert("นำเข้าข้อมูลแล้ว ✅");
      } catch {
        alert("ไฟล์ไม่ถูกต้อง");
      }
    };
    reader.readAsText(file);
  }

  // ---------- วาดหน้าจอ ----------
  if (loadError) return <p className="my-4">{loadError}</p>;
  if (!dataset || !progress) return <p className="mt-20 text-center">กำลังโหลดข้อสอบ… 🧠</p>;

  if (screen === "play" && game) return PlayScreen();
  if (screen === "result" && result) return ResultScreen();
  return HomeScreen();

  // ===================== หน้าหลัก =====================
  function HomeScreen() {
    if (!dataset || !progress) return null;
    const level = Math.floor(progress.xp / XP_PER_LEVEL);
    const xpInLevel = progress.xp % XP_PER_LEVEL;
    const visibleQuestions = getFilteredQuestions();
    const masteredCount = visibleQuestions.filter((q) => progress.ok[q.id] > 0).length;
    const visibleIds = new Set(visibleQuestions.map((q) => q.id));
    const missedCount = progress.bad.filter((id) => visibleIds.has(id)).length;
    const todayLog = progress.log[toDateKey()] || { a: 0 };
    const yearTabs: [YearFilter, string][] = [["all", "ทุกชุด"], [0, "ชุดฝึก"], ...years.map((y): [YearFilter, string] => [y, String(y)])];
    const subjectTabs: [SubjectFilter, string][] = [["th", "🧠 คิดวิเคราะห์"], ["en", "🇬🇧 อังกฤษ"], ["law", "⚖️ กฎหมาย"], ["all", "🌈 รวม"]];
    const practiceTabs: [PracticeType, string][] = [["quiz", "🎯 ควิซ"], ["card", "🃏 แฟลชการ์ด"]];
    const visibleTopics = dataset.topics.filter(
      (topic) => (subjectFilter === "all" || topic.subject === subjectFilter) && dataset.questions.some((q) => q.topicId === topic.id && matchesYear(q))
    );
    const modeButton = "rounded-[20px] px-2.5 py-3.5 text-left text-[17px] font-extrabold leading-tight text-white shadow-chunk " + PRESS;
    const modeHint = "mt-0.5 block text-[13px] font-medium opacity-95";
    return (
      <>
        <div className="rounded-3xl bg-linear-135 from-pur to-pink p-4 text-white shadow-chunk">
          <div className={ROW}>
            <h1 className="text-2xl font-bold">🧠 ติว ก.พ. ภาค ก.</h1>
            <span className="flex-1" />
            <span className={PILL}>🔥 {currentStreak(progress)} วัน</span>
          </div>
          <div className={`${ROW} mt-2 mb-1.5`}>
            <span className={PILL}>⭐ เลเวล {level + 1}</span>
            <b>{LEVEL_NAMES[Math.min(level, LEVEL_NAMES.length - 1)]}</b>
            <span className="flex-1" />
            <small className="opacity-90">{progress.xp} XP</small>
          </div>
          <ProgressBar percent={(xpInLevel / XP_PER_LEVEL) * 100} trackClass="bg-black/12" fillClass="bg-org" />
          <small className="opacity-90">ทำถูกแล้ว {masteredCount}/{visibleQuestions.length} ข้อ · คอมโบสูงสุด {progress.best} ติด</small>
          <div className={`${ROW} mt-2 justify-between`}>
            {Array.from({ length: 7 }, (_, k) => {
              const date = new Date(Date.now() - (6 - k) * DAY_MS);
              const played = progress.log[toDateKey(date)];
              return (
                <span
                  key={k}
                  className={`w-[13%] rounded-xl py-0.5 text-center text-[13px] font-bold leading-[1.3] ${played ? "bg-white/55 text-[#7a2d00]" : "bg-white/22"}`}
                >
                  {WEEKDAYS[date.getDay()]}<br />{played ? "🔥" : "·"}
                </span>
              );
            })}
          </div>
          <small className="opacity-90">
            📅 เล่นแล้ว {Object.keys(progress.log).length} วัน · วันนี้ตอบ {todayLog.a} ข้อ · ไฟต่อเนื่องสูงสุด {progress.bestDays || 0} วัน
          </small>
        </div>

        <Segmented items={yearTabs} value={yearFilter} onChange={setYearFilter} className="mt-3.5 flex-wrap rounded-[20px]" />
        <Segmented items={subjectTabs} value={subjectFilter} onChange={setSubjectFilter} className="mt-2 rounded-full" />

        <div className="my-3.5 grid grid-cols-2 gap-2.5">
          <button className={`${modeButton} bg-pur`} onClick={() => startGame("mixed")}>🎲 สุ่มผสม<span className={modeHint}>10 ข้อ ทุกหัวข้อ</span></button>
          <button className={`${modeButton} bg-red`} onClick={() => startGame("lives")}>❤️ 3 หัวใจ<span className={modeHint}>ผิด 3 ครั้งจบเกม!</span></button>
          <button className={`${modeButton} bg-org`} onClick={() => startGame("timed")}>⏱️ จับเวลา<span className={modeHint}>15 ข้อ ข้อละ {SECONDS_PER_QUESTION} วิ</span></button>
          <button className={`${modeButton} bg-blu`} onClick={() => startGame("review")}>📌 ทบทวนข้อพลาด<span className={modeHint}>{missedCount} ข้อรอแก้มือ</span></button>
        </div>

        <h2 className="mx-0.5 mt-[18px] mb-2 text-[19px] font-bold">
          เลือกหัวข้อที่อยากฝึก{yearFilter === "all" ? "" : yearFilter === 0 ? " · ชุดฝึก" : ` · ข้อสอบปี ${yearFilter}`}
        </h2>
        <Segmented items={practiceTabs} value={practiceType} onChange={setPracticeType} className="mb-2.5 rounded-full" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
          {visibleTopics.map((topic) => {
            const topicQuestions = dataset.questions.filter((q) => q.topicId === topic.id && matchesYear(q));
            const masteredInTopic = topicQuestions.filter((q) => progress.ok[q.id] > 0).length;
            return (
              <button
                key={topic.id}
                style={withColorVar(topicColor(topic.id))}
                onClick={() => startGame("topic", topic.id)}
                className={`rounded-[18px] border-b-[6px] bg-white p-3 text-left shadow-chunk [border-bottom-color:var(--c)] ${PRESS}`}
              >
                <em className="text-[26px] not-italic">{TOPIC_EMOJI[topic.id - 1]}</em>
                <b className="block text-base leading-tight">{topic.name}</b>
                <small className="opacity-70">{masteredInTopic}/{topicQuestions.length} ข้อ {masteredInTopic === topicQuestions.length ? "🏆" : ""}</small>
                <div className="mt-1.5">
                  <ProgressBar percent={(masteredInTopic / topicQuestions.length) * 100} trackClass="bg-[#eee]" fillClass="bg-(--c)" heightClass="h-2" />
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex items-center justify-between text-[15px]">
          <span>💾 บันทึกในเครื่องนี้อัตโนมัติ</span>
          <span>
            <button className={ROUND_BTN} title="สำรองข้อมูล" onClick={exportProgress}>💾</button>{" "}
            <button className={ROUND_BTN} title="นำเข้า" onClick={() => importInputRef.current?.click()}>📥</button>
            <input ref={importInputRef} type="file" accept=".json,application/json" hidden
              onChange={(e) => { importProgress(e.target.files?.[0]); e.target.value = ""; }} />
          </span>
        </div>
        <div className="mt-3.5 flex items-center justify-between text-[15px]">
          <span>🔊 เสียงเกม</span>
          <button className={ROUND_BTN} onClick={() => updateProgress((p) => { p.snd = !p.snd; })}>{progress.snd ? "🔊" : "🔇"}</button>
        </div>
      </>
    );
  }

  // ===================== หน้าทำข้อสอบ =====================
  function PlayScreen() {
    if (!game || !progress) return null;
    const question = game.questions[game.index];
    const color = topicColor(question.topicId);
    const isAnswered = game.pickedIndex !== null;
    const isCorrect = game.pickedIndex === question.answerIndex;
    const hudText =
      game.mode === "lives" ? "❤️".repeat(Math.max(game.lives, 0)) + "🖤".repeat(Math.min(3, 3 - Math.max(game.lives, 0)))
      : game.mode === "timed" ? `⏱️ ${Math.max(secondsLeft, 0)}`
      : `🔥 ${game.combo}`;
    const praise = ["เยี่ยมมาก! 🎉", "ถูกต้อง! 💪", "สุดยอด! ⭐", "ใช่เลย! 🔥"][game.index % 4];
    const showAnswer = game.isFlashcard ? game.isFlipped : isAnswered;
    const answerLine = `เฉลย: ${CHOICE_LETTERS[question.answerIndex]}. ${question.answerText}`;
    return (
      <>
        <div className="mb-2.5 flex items-center gap-2.5">
          <button className={ROUND_BTN} onClick={quitGame}>✕</button>
          <div className="flex-1">
            <ProgressBar percent={(game.index / game.questions.length) * 100} trackClass="bg-[#e8dcc4]" fillClass="bg-grn" />
          </div>
          <div className="min-w-[60px] text-right font-extrabold">{hudText}</div>
        </div>
        <div className="rounded-3xl bg-white p-4 shadow-chunk" style={withColorVar(color)}>
          <span className="mb-2 inline-block rounded-full bg-(--c) px-3 py-0.5 text-[14px] font-bold text-white">
            {TOPIC_EMOJI[question.topicId - 1]} {topicById[question.topicId]?.name} · {question.year ? `ปี ${question.year}${question.round ? ` รอบ ${question.round}` : ""} ` : ""}ข้อ {question.number || question.id}
          </span>
          {question.context.length > 0 && (
            <div className="mt-1.5 mb-2.5 whitespace-pre-wrap rounded-[14px] border-2 border-dashed border-blu bg-[#eef6ff] px-3 py-2.5 text-[16px]">
              {question.context.join("\n")}
            </div>
          )}
          <div className="mt-1 mb-3 whitespace-pre-wrap text-[19px] font-bold">{question.text}</div>

          {question.options.map((option, i) => {
            const state =
              showAnswer && i === question.answerIndex ? "correct"
              : !game.isFlashcard && isAnswered && i === game.pickedIndex && i !== question.answerIndex ? "wrong"
              : "idle";
            const className = `${OPTION} ${OPTION_STATE[state]}`;
            const content = (
              <>
                <b className="grid size-8 flex-none place-items-center rounded-full bg-(--c) text-white">{CHOICE_LETTERS[i]}</b>
                <span>{option}</span>
              </>
            );
            return game.isFlashcard ? (
              <div key={i} className={className} style={withColorVar(TOPIC_COLORS[i])}>{content}</div>
            ) : (
              <button key={i} className={className} style={withColorVar(TOPIC_COLORS[i])} disabled={isAnswered} onClick={() => selectOption(i)}>{content}</button>
            );
          })}

          {game.isFlashcard && !game.isFlipped && <Btn variant="alt" onClick={() => setGame({ ...game, isFlipped: true })}>🃏 พลิกดูเฉลย</Btn>}

          {showAnswer && (
            <div>
              <div className={`mt-1.5 rounded-[18px] px-3.5 py-3 font-bold ${game.isFlashcard || isCorrect ? "bg-[#dcfce7] text-[#14532d]" : "bg-[#fee2e2] text-[#7f1d1d]"}`}>
                {game.isFlashcard
                  ? answerLine
                  : isCorrect
                    ? praise + (game.combo > 2 ? ` คอมโบ x${game.combo}!` : "")
                    : `${game.pickedIndex === -1 ? "หมดเวลา! ⏰ " : "ยังไม่ใช่นะ 😅 "}${answerLine}`}
              </div>
              {question.steps.map((step, k) => {
                const numbered = step.match(/^ขั้นที่ (\d+)\s*(.*)$/);
                return (
                  <div key={k} className="mt-2 flex gap-2 font-normal text-ink">
                    {numbered && <b className="h-6 flex-none rounded-[10px] bg-pur px-2 text-[14px] text-white">{numbered[1]}</b>}
                    <span>{numbered ? numbered[2] : step}</span>
                  </div>
                );
              })}
              {game.isFlashcard ? (
                <>
                  <Btn variant="good" onClick={() => rateCard(true)}>✅ จำได้แล้ว</Btn>
                  <Btn variant="danger" onClick={() => rateCard(false)}>🔁 ยังไม่แน่น เก็บไว้ทบทวน</Btn>
                </>
              ) : (
                <Btn variant={isCorrect ? "good" : "main"} onClick={() => goToNextQuestion(game)}>
                  {game.index + 1 >= game.questions.length ? "ดูผลคะแนน 🏁" : "ข้อต่อไป ➜"}
                </Btn>
              )}
            </div>
          )}
        </div>
      </>
    );
  }

  // ===================== หน้าสรุปผล =====================
  function ResultScreen() {
    if (!result) return null;
    const emoji = result.isDead ? "💔" : result.stars === 3 ? "🏆" : result.stars === 2 ? "🎉" : result.stars === 1 ? "👍" : "💪";
    return (
      <div className="rounded-3xl bg-white p-4 text-center shadow-chunk">
        <div className="text-[72px]">{emoji}</div>
        <div>{result.isDead ? "หัวใจหมดแล้ว!" : "จบรอบแล้ว!"}</div>
        <div className="text-[44px] font-black text-pur">{result.correctCount}/{result.total}</div>
        <div className="text-[34px]">{"⭐".repeat(result.stars)}{"☆".repeat(3 - result.stars)}</div>
        <p className="my-4">ได้ <b>+{result.xpGained} XP</b> · คอมโบสูงสุด {result.maxCombo} 🔥</p>
        {result.wrongIds.length ? (
          <Btn variant="danger" onClick={retryWrongQuestions}>📌 ทำข้อที่พลาดซ้ำ ({result.wrongIds.length})</Btn>
        ) : (
          <p className="my-4">🎊 ไม่พลาดเลย!</p>
        )}
        <Btn onClick={playAgain}>🔄 เล่นอีกรอบ</Btn>
        <Btn variant="alt" onClick={goHome}>🏠 หน้าหลัก</Btn>
      </div>
    );
  }
}
