import type { Progress } from "./types";

export const KEY = "kp70_game_v1";

export const defaultProgress = (): Progress => ({
  xp: 0,
  best: 0,
  ok: {},
  bad: [],
  day: "",
  days: 0,
  bestDays: 0,
  log: {},
  ts: 0,
  snd: true,
  played: 0,
});

export const toDateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function loadProgress(): Progress {
  const base = defaultProgress();
  try {
    const raw = localStorage.getItem(KEY);
    const p: Progress = raw ? { ...base, ...JSON.parse(raw) } : base;
    // ข้อมูลเก่าเก็บวันเป็นรูปแบบ toDateString()
    if (p.day && !/^\d{4}-/.test(p.day)) {
      const old = new Date(p.day);
      p.day = isNaN(old.getTime()) ? "" : toDateKey(old);
    }
    return p;
  } catch {
    return base;
  }
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* โหมดส่วนตัว/พื้นที่เต็ม */
  }
}

/** รวมข้อมูลที่นำเข้ากับข้อมูลในเครื่อง (เก็บค่าที่ดีกว่าของแต่ละฝั่ง) */
export function mergeProgress(local: Progress, imported: Partial<Progress>, validIds: Set<number>): Progress {
  const importedIsNewer = (imported.ts || 0) > (local.ts || 0);
  const base = (importedIsNewer ? imported : local) as Progress;
  const ok: Record<number, number> = { ...(imported.ok || {}) };
  for (const id in local.ok) ok[id] = Math.max(ok[id] || 0, local.ok[id]);
  const log: Record<string, { a: number; c: number }> = { ...(imported.log || {}) };
  for (const day in local.log) {
    const mine = local.log[day];
    const theirs = log[day] || { a: 0, c: 0 };
    log[day] = { a: Math.max(mine.a, theirs.a), c: Math.max(mine.c, theirs.c) };
  }
  const merged: Progress = {
    ...local,
    ...base,
    ok,
    log,
    xp: Math.max(local.xp, imported.xp || 0),
    best: Math.max(local.best, imported.best || 0),
    bestDays: Math.max(local.bestDays || 0, imported.bestDays || 0),
    played: Math.max(local.played, imported.played || 0),
  };
  merged.bad = (base.bad || []).filter((id) => !(ok[id] > 0) && validIds.has(id));
  return merged;
}
