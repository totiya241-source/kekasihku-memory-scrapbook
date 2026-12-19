import { describe, expect, it } from "vitest";

import { dueItems, pushMessage, wibClock } from "@/lib/push-schedule";
import { defaultKuliah } from "@/lib/schedule";

// 2026-12-21 is a Monday. WIB = UTC+7.
const wib = (time: string, day = "2026-12-21") => new Date(`${day}T${time}:00+07:00`);
const ids = (now: Date, nightModeDate: string | null = null, kuliah = defaultKuliah()) =>
  dueItems({ kuliah, nightModeDate }, now).items.map((i) => i.id);

describe("background reminders (WIB)", () => {
  it("reads the clock in WIB whatever the server timezone", () => {
    expect(wibClock(new Date("2026-12-20T22:00:00Z"))).toEqual({ day: "2026-12-21", weekday: 1, minute: 300 });
  });

  it("sends each item at its schedule time: 05:00 Subuh, 06:00 Olahraga, 07:00 Sarapan", () => {
    expect(ids(wib("05:00"))).toEqual(["subuh"]);
    expect(ids(wib("06:00"))).toEqual(["olahraga"]);
    expect(ids(wib("07:00"))).toEqual(["sarapan"]);
    expect(ids(wib("04:59"))).toEqual([]);
    expect(ids(wib("05:30"))).toEqual([]);
  });

  it("uses the class time set for that weekday, and skips class on Sunday", () => {
    const kuliah = { ...defaultKuliah(), "1": { matkul: "Kalkulus", start: "09:15", end: "11:00" } };
    const due = dueItems({ kuliah, nightModeDate: null }, wib("09:15"));
    expect(due.items.map((i) => i.title)).toEqual(["Kuliah — Kalkulus"]);
    expect(ids(wib("13:00"), null, kuliah)).toEqual([]);
    expect(ids(wib("13:00", "2026-12-22"), null, kuliah)).toEqual(["kuliah"]);
    expect(ids(wib("13:00", "2026-12-20"))).toEqual([]);
  });

  it("Mode Izin Nongki Malam moves bedtime to 23:00 only on the day it is on", () => {
    expect(ids(wib("22:00"))).toEqual(["tidur"]);
    expect(ids(wib("23:00"))).toEqual([]);
    expect(ids(wib("22:00"), "2026-12-21")).toEqual(["malam"]);
    expect(ids(wib("23:00"), "2026-12-21")).toEqual(["tidur"]);
    expect(ids(wib("22:00"), "2026-12-20")).toEqual(["tidur"]);
  });

  it("carries the activity title and its personal note", () => {
    const [item] = dueItems({ kuliah: defaultKuliah(), nightModeDate: null }, wib("10:00")).items;
    expect(item && pushMessage(item)).toEqual({ title: "🎮 Waktunya: Main game", body: "jangan lama-lama", tag: "jadwal-game" });
  });
});
