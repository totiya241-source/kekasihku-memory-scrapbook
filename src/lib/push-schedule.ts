// Pure rules for background reminders: which schedule items are due right now in WIB.
import { z } from "zod";

import { buildSchedule, formatTime, type DayItem, type KuliahWeek } from "./schedule";

/** Reminders follow Asia/Jakarta (WIB, UTC+7, no daylight saving) wherever the server runs. */
export const WIB_OFFSET_MINUTES = 7 * 60;
/** A reminder is still sent this many minutes after its start, in case one check was missed. */
export const PUSH_WINDOW_MINUTES = 3;

export const kuliahSchema = z.record(
  z.string().max(2),
  z.object({ matkul: z.string().max(80), start: z.string().max(5), end: z.string().max(5) }),
);

export interface PushSettings {
  kuliah: KuliahWeek;
  /** The WIB date (YYYY-MM-DD) on which Mode Izin Nongki Malam is on, else null. */
  nightModeDate: string | null;
}

export interface WibClock {
  day: string;
  /** 0 = Minggu .. 6 = Sabtu */
  weekday: number;
  /** Minutes after WIB midnight. */
  minute: number;
}

export function wibClock(now: Date): WibClock {
  const d = new Date(now.getTime() + WIB_OFFSET_MINUTES * 60_000);
  return {
    day: d.toISOString().slice(0, 10),
    weekday: d.getUTCDay(),
    minute: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

/** Active items whose start time has just arrived for this device's settings. */
export function dueItems(settings: PushSettings, now: Date): { day: string; items: DayItem[] } {
  const clock = wibClock(now);
  const items = buildSchedule({
    nightMode: settings.nightModeDate === clock.day,
    kuliah: settings.kuliah,
    weekday: clock.weekday,
  }).filter((i) => i.active && i.start <= clock.minute && i.start > clock.minute - PUSH_WINDOW_MINUTES);
  return { day: clock.day, items };
}

export interface PushMessage {
  title: string;
  body: string;
  tag: string;
}

export function pushMessage(item: DayItem): PushMessage {
  return {
    title: `${item.emoji} Waktunya: ${item.title}`,
    body: item.note ?? `Jam ${formatTime(item.start)} ya sayang ❤️`,
    tag: `jadwal-${item.id}`,
  };
}
