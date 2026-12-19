import { describe, expect, it } from "vitest";

import {
  buildSchedule,
  currentStreak,
  dayStats,
  defaultKuliah,
  defaultState,
  getTimeline,
  greeting,
  rollover,
  totalPoints,
  type LoveState,
} from "@/lib/schedule";

const kuliah = defaultKuliah();
// 2026-12-19 is a Saturday, 2026-12-20 a Sunday.
const SAT = "2026-12-19";
const at = (h: number, m = 0) => h * 3600 + m * 60;

describe("jadwal harian", () => {
  it("has 15 items, 14 of them active on a normal day", () => {
    const items = buildSchedule({ nightMode: false, kuliah, weekday: 6 });
    expect(items).toHaveLength(15);
    expect(items.filter((i) => i.active)).toHaveLength(14);
  });

  it("shows the running activity and counts down to the next one", () => {
    const items = buildSchedule({ nightMode: false, kuliah, weekday: 6 });
    const t = getTimeline(items, at(10, 30));
    expect(t.current?.id).toBe("game");
    expect(t.next?.id).toBe("mandi");
    expect(t.secondsUntilNext).toBe(30 * 60);
  });

  it("counts down across midnight to the 05:00 wake-up", () => {
    const items = buildSchedule({ nightMode: false, kuliah, weekday: 6 });
    const t = getTimeline(items, at(23, 0));
    expect(t.current?.id).toBe("tidur");
    expect(t.next?.id).toBe("subuh");
    expect(t.secondsUntilNext).toBe(6 * 3600);
  });

  it("night permission moves bedtime from 22:00 to the 23:00 curfew", () => {
    const off = buildSchedule({ nightMode: false, kuliah, weekday: 6 });
    expect(off.find((i) => i.id === "tidur")?.start).toBe(22 * 60);
    expect(off.find((i) => i.id === "malam")?.active).toBe(false);

    const on = buildSchedule({ nightMode: true, kuliah, weekday: 6 });
    expect(on.find((i) => i.id === "tidur")?.start).toBe(23 * 60);
    expect(on.find((i) => i.id === "malam")?.active).toBe(true);
    expect(getTimeline(on, at(22, 30)).current?.id).toBe("malam");
    expect(getTimeline(on, at(23, 0)).current?.id).toBe("tidur");
  });

  it("uses the class edited for that weekday", () => {
    const week = { ...kuliah, "3": { matkul: "Statistika", start: "09:30", end: "11:00" } };
    const item = buildSchedule({ nightMode: false, kuliah: week, weekday: 3 }).find((i) => i.id === "kuliah");
    expect(item?.title).toBe("Kuliah — Statistika");
    expect(item?.start).toBe(9 * 60 + 30);
  });

  it("greets by time of day", () => {
    expect(greeting(6)).toBe("Selamat Pagi Sayang");
    expect(greeting(12)).toBe("Selamat Siang Cintaku");
    expect(greeting(21)).toBe("Selamat Istirahat Malam");
  });
});

describe("streak, poin dan reset harian", () => {
  const allIds = buildSchedule({ nightMode: false, kuliah, weekday: 6 })
    .filter((i) => i.active)
    .map((i) => i.id);
  const withDone = (done: string[]): LoveState => {
    const s = defaultState(SAT);
    return { ...s, day: { ...s.day, done, journal: "hari ini seru" } };
  };

  it("gives 10 points per finished item plus 20 when the target is reached", () => {
    expect(dayStats(withDone(allIds.slice(0, 3)).day, kuliah).points).toBe(30);
    const full = dayStats(withDone(allIds).day, kuliah);
    expect(full.reached).toBe(true);
    expect(full.points).toBe(14 * 10 + 20);
  });

  it("resets the day on a new date and keeps points and streak", () => {
    const next = rollover(withDone(allIds), "2026-12-20");
    expect(next.day.date).toBe("2026-12-20");
    expect(next.day.done).toEqual([]);
    expect(next.day.journal).toBe("");
    expect(totalPoints(next)).toBe(160);
    expect(currentStreak(next, "2026-12-20")).toBe(1);
  });

  it("breaks the streak after a day without reaching the target", () => {
    const day2 = rollover(withDone(allIds), "2026-12-20");
    const day3 = rollover(day2, "2026-12-21");
    expect(currentStreak(day3, "2026-12-21")).toBe(0);
  });

  it("does nothing when the date has not changed", () => {
    const s = withDone(allIds);
    expect(rollover(s, SAT)).toBe(s);
  });
});
