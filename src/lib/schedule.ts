// Pure schedule, streak and points rules. No browser APIs here so it stays testable.

export type ItemKind = "plain" | "game" | "kuliah" | "home" | "free" | "sleep" | "night";

export interface DayItem {
  id: string;
  /** Minutes after local midnight. */
  start: number;
  end: number | null;
  title: string;
  note: string | null;
  kind: ItemKind;
  emoji: string;
  /** Inactive items are shown dimmed and do not count toward progress. */
  active: boolean;
}

export interface KuliahEntry {
  matkul: string;
  start: string;
  end: string;
}
/** Keys "1".."6" = Senin..Sabtu. */
export type KuliahWeek = Record<string, KuliahEntry>;

export const KULIAH_DAYS: readonly { key: string; label: string }[] = [
  { key: "1", label: "Senin" },
  { key: "2", label: "Selasa" },
  { key: "3", label: "Rabu" },
  { key: "4", label: "Kamis" },
  { key: "5", label: "Jumat" },
  { key: "6", label: "Sabtu" },
];

export function defaultKuliah(): KuliahWeek {
  const week: KuliahWeek = {};
  for (const d of KULIAH_DAYS) week[d.key] = { matkul: "", start: "13:00", end: "15:00" };
  return week;
}

type BaseItem = Omit<DayItem, "active">;

const BASE: readonly BaseItem[] = [
  { id: "subuh", start: 300, end: null, title: "Bangun pagi (Sholat Subuh)", note: null, kind: "plain", emoji: "🌅" },
  { id: "olahraga", start: 360, end: null, title: "Olahraga", note: null, kind: "plain", emoji: "🏃" },
  { id: "sarapan", start: 420, end: 480, title: "Sarapan", note: null, kind: "plain", emoji: "🍳" },
  { id: "bersih", start: 480, end: 540, title: "Bersih-bersih rumah", note: null, kind: "plain", emoji: "🧹" },
  { id: "game", start: 600, end: 660, title: "Main game", note: "jangan lama-lama", kind: "game", emoji: "🎮" },
  { id: "mandi", start: 660, end: 690, title: "Mandi", note: "ini tergantung kamu", kind: "plain", emoji: "🚿" },
  { id: "zuhur", start: 720, end: null, title: "Sholat Zuhur", note: null, kind: "plain", emoji: "🕌" },
  { id: "kuliah", start: 780, end: null, title: "Kuliah", note: "sesuain schedulenya", kind: "kuliah", emoji: "📚" },
  { id: "ashar", start: 900, end: null, title: "Sholat Ashar", note: null, kind: "plain", emoji: "🕌" },
  {
    id: "nongki",
    start: 960,
    end: 1020,
    title: "Nongkiiii",
    note: "pokoknya magrib udah dirumahhh ya cintaaa",
    kind: "home",
    emoji: "☕",
  },
  { id: "maghrib", start: 1080, end: null, title: "Sholat Maghrib + Ngaji", note: null, kind: "plain", emoji: "📖" },
  { id: "isya", start: 1140, end: 1170, title: "Sholat Isya", note: null, kind: "plain", emoji: "🌙" },
  {
    id: "bebas",
    start: 1170,
    end: 1320,
    title: "Waktu Bebas Produktif",
    note: "ini kamu atur aja enaknya gimana sayang",
    kind: "free",
    emoji: "✨",
  },
  {
    id: "tidur",
    start: 1320,
    end: null,
    title: "Tidurrrr",
    note: "kalo bisaa jam segini kamu udah bisa bobo sayang, kalo misal lewat dari jam segini takutnya kamu malah ga bangun jam 5",
    kind: "sleep",
    emoji: "😴",
  },
  {
    id: "malam",
    start: 1380,
    end: null,
    title: "Batas Nongki Malam",
    note: "kalo mau nongki malam gapapa tapi ga boleh lewat dari jam 11. semoga kamu bisaa yaa 😚😊❤️",
    kind: "night",
    emoji: "🌃",
  },
];

export function parseTime(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatRange(item: Pick<DayItem, "start" | "end">): string {
  return item.end === null ? formatTime(item.start) : `${formatTime(item.start)} – ${formatTime(item.end)}`;
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export interface BuildOptions {
  nightMode: boolean;
  kuliah: KuliahWeek;
  /** 0 = Minggu .. 6 = Sabtu */
  weekday: number;
}

/** The 15 items for one day, with night mode and today's class applied, sorted by start time. */
export function buildSchedule({ nightMode, kuliah, weekday }: BuildOptions): DayItem[] {
  const items = BASE.map((base): DayItem => {
    if (base.kind === "kuliah") {
      if (weekday === 0) return { ...base, title: "Kuliah (Minggu libur)", active: false };
      const entry = kuliah[String(weekday)];
      const start = (entry ? parseTime(entry.start) : null) ?? base.start;
      const endRaw = entry ? parseTime(entry.end) : null;
      const end = endRaw !== null && endRaw > start ? endRaw : null;
      const matkul = entry?.matkul.trim() ?? "";
      return { ...base, start, end, title: matkul ? `Kuliah — ${matkul}` : "Kuliah", active: true };
    }
    if (base.kind === "sleep") {
      // Night permission moves the bedtime alarm from 22:00 to the 23:00 curfew.
      return { ...base, start: nightMode ? 1380 : base.start, active: true };
    }
    if (base.kind === "night") {
      return nightMode ? { ...base, start: 1320, end: 1380, active: true } : { ...base, active: false };
    }
    return { ...base, active: true };
  });
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.start - b.item.start || a.index - b.index)
    .map((x) => x.item);
}

export interface Timeline {
  /** Latest active item whose start has passed today. */
  started: DayItem | null;
  /** `started` while it is still running; null in a gap or before the first item. */
  current: DayItem | null;
  next: DayItem | null;
  secondsUntilNext: number;
}

export function getTimeline(items: readonly DayItem[], nowSeconds: number): Timeline {
  const active = items.filter((i) => i.active);
  const nowMin = nowSeconds / 60;
  let started: DayItem | null = null;
  for (const item of active) if (item.start <= nowMin) started = item;
  const current = started && (started.end === null || nowMin < started.end) ? started : null;
  const next = active.find((i) => i.start > nowMin) ?? active[0] ?? null;
  const secondsUntilNext = next ? (((next.start * 60 - nowSeconds) % 86400) + 86400) % 86400 : 0;
  return { started, current, next, secondsUntilNext };
}

export function greeting(hour: number): string {
  if (hour >= 4 && hour < 11) return "Selamat Pagi Sayang";
  if (hour >= 11 && hour < 15) return "Selamat Siang Cintaku";
  if (hour >= 15 && hour < 18) return "Selamat Sore Sayangku";
  return "Selamat Istirahat Malam";
}

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function prevDateKey(key: string): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

export function weekdayOf(key: string): number {
  return parseDateKey(key).getDay();
}

// ---------- Day state, streak and points ----------

export const POINTS_PER_ITEM = 10;
export const TARGET_BONUS = 20;
/** Share of the day's active items that counts as "target tercapai". */
export const TARGET_RATIO = 0.8;

export interface DayState {
  date: string;
  done: string[];
  mood: string | null;
  journal: string;
  homeAfternoon: boolean;
  homeNight: boolean;
  nightMode: boolean;
  activity: string | null;
}

export interface Coupon {
  id: string;
  name: string;
  date: string;
  used: boolean;
}

export interface LoveState {
  day: DayState;
  /** Consecutive target days up to and including `streakDate` (never today). */
  streakBase: number;
  streakDate: string | null;
  /** Points earned on previous days. */
  bankedPoints: number;
  spentPoints: number;
  coupons: Coupon[];
  photo: string | null;
  kuliah: KuliahWeek;
  theme: "light" | "dark";
  gameEnd: number | null;
}

export function emptyDay(date: string): DayState {
  return {
    date,
    done: [],
    mood: null,
    journal: "",
    homeAfternoon: false,
    homeNight: false,
    nightMode: false,
    activity: null,
  };
}

export function defaultState(today: string): LoveState {
  return {
    day: emptyDay(today),
    streakBase: 0,
    streakDate: null,
    bankedPoints: 0,
    spentPoints: 0,
    coupons: [],
    photo: null,
    kuliah: defaultKuliah(),
    theme: "light",
    gameEnd: null,
  };
}

export interface DayStats {
  items: DayItem[];
  activeCount: number;
  doneCount: number;
  target: number;
  reached: boolean;
  points: number;
  percent: number;
}

export function dayStats(day: DayState, kuliah: KuliahWeek): DayStats {
  const items = buildSchedule({ nightMode: day.nightMode, kuliah, weekday: weekdayOf(day.date) });
  const activeIds = new Set(items.filter((i) => i.active).map((i) => i.id));
  const activeCount = activeIds.size;
  const doneCount = day.done.filter((id) => activeIds.has(id)).length;
  const target = Math.ceil(activeCount * TARGET_RATIO);
  const reached = activeCount > 0 && doneCount >= target;
  const points = doneCount * POINTS_PER_ITEM + (reached ? TARGET_BONUS : 0);
  const percent = activeCount === 0 ? 0 : Math.round((doneCount / activeCount) * 100);
  return { items, activeCount, doneCount, target, reached, points, percent };
}

/** Starts a fresh day when the local date changed, banking yesterday's points and streak. */
export function rollover(state: LoveState, today: string): LoveState {
  if (state.day.date === today) return state;
  const old = dayStats(state.day, state.kuliah);
  let { streakBase, streakDate } = state;
  if (old.reached) {
    streakBase = (streakDate === prevDateKey(state.day.date) ? streakBase : 0) + 1;
    streakDate = state.day.date;
  }
  return {
    ...state,
    streakBase,
    streakDate,
    bankedPoints: state.bankedPoints + old.points,
    gameEnd: null,
    day: emptyDay(today),
  };
}

export function currentStreak(state: LoveState, today: string): number {
  const base = state.streakDate === prevDateKey(today) ? state.streakBase : 0;
  const reachedToday = state.day.date === today && dayStats(state.day, state.kuliah).reached;
  return base + (reachedToday ? 1 : 0);
}

export function totalPoints(state: LoveState): number {
  return Math.max(0, state.bankedPoints + dayStats(state.day, state.kuliah).points - state.spentPoints);
}

export interface ReportInput {
  dateLabel: string;
  stats: DayStats;
  day: DayState;
  moodLabel: string | null;
  streak: number;
  points: number;
}

export function buildReport({ dateLabel, stats, day, moodLabel, streak, points }: ReportInput): string {
  const lines: string[] = [
    "❤️ *LAPORAN KEGIATAN KEKASIHKU* ❤️",
    `📅 ${dateLabel}`,
    "",
    `✅ Progres: ${stats.doneCount}/${stats.activeCount} (${stats.percent}%)`,
    `🔥 Streak: ${streak} hari`,
    `💖 Love Points: ${points}`,
  ];
  if (moodLabel) lines.push(`😊 Mood: ${moodLabel}`);
  if (day.activity) lines.push(`✨ Waktu bebas: ${day.activity}`);
  lines.push("", "*Jadwal hari ini:*");
  for (const item of stats.items) {
    if (!item.active) continue;
    lines.push(`${day.done.includes(item.id) ? "✅" : "⬜"} ${formatRange(item)} ${item.title}`);
  }
  lines.push("");
  lines.push(`🏠 Pulang nongki sore: ${day.homeAfternoon ? "sudah sampai rumah" : "belum lapor"}`);
  if (day.nightMode) {
    lines.push(`🌃 Pulang nongki malam: ${day.homeNight ? "sudah sampai rumah" : "belum lapor"}`);
  }
  const journal = day.journal.trim();
  if (journal) lines.push("", `📝 *Catatan:* ${journal}`);
  return lines.join("\n");
}
