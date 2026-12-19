import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellRing, Flame, Heart, Moon, Send, Sun } from "lucide-react";
import { toast } from "sonner";

import { HeartBurst } from "@/components/love/Extras";
import { HeaderCard } from "@/components/love/HeaderCard";
import { OfflineBadge } from "@/components/love/OfflineBadge";
import { PushCard } from "@/components/love/PushCard";
import { Rewards } from "@/components/love/Rewards";
import { ScheduleList, type ScheduleHandlers } from "@/components/love/ScheduleList";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useLoveStore, useNow } from "@/hooks/use-love-store";
import { APP_TITLE, HOME_MESSAGE, LOVE_NOTES, MOODS, REWARDS } from "@/lib/love-content";
import {
  buildReport,
  currentStreak,
  dateKey,
  dayStats,
  formatCountdown,
  formatRange,
  formatTime,
  getTimeline,
  rollover,
  totalPoints,
  type LoveState,
} from "@/lib/schedule";
import { isPushActive } from "@/lib/push-client";
import { getAudio, notify, playBell, playTick } from "@/lib/sound";

const DESCRIPTION =
  "Jurnal scrapbook pengingat jadwal harian: 15 kegiatan, love notes, streak, dan laporan harian untuk kekasihku.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kegiatan Kekasihku ❤️ — Jurnal jadwal harian" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Kegiatan Kekasihku ❤️ — Jurnal jadwal harian" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { state, update } = useLoveStore();
  const now = useNow();
  if (!state || !now) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="font-hand text-3xl text-muted-foreground">Membuka jurnal…</p>
      </main>
    );
  }
  return <Journal state={state} update={update} now={now} />;
}

const randomNote = (not?: number) => {
  let i = Math.floor(Math.random() * LOVE_NOTES.length);
  if (i === not) i = (i + 1) % LOVE_NOTES.length;
  return i;
};

function Journal({
  state,
  update,
  now,
}: {
  state: LoveState;
  update: (fn: (s: LoveState) => LoveState) => void;
  now: Date;
}) {
  const today = dateKey(now);
  const nowMs = now.getTime();
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const { day } = state;

  const [noteIdx, setNoteIdx] = useState(() => randomNote());
  const [burst, setBurst] = useState(0);
  const [notifOn, setNotifOn] = useState(
    () => typeof Notification !== "undefined" && Notification.permission === "granted",
  );

  const stats = useMemo(() => dayStats(day, state.kuliah), [day, state.kuliah]);
  const timeline = getTimeline(stats.items, nowSec);
  const streak = currentStreak(state, today);
  const points = totalPoints(state);
  const dateLabel = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // New local date: start a clean page, keep points and streak.
  useEffect(() => {
    if (day.date !== today) update((s) => rollover(s, today));
  }, [day.date, today, update]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", state.theme === "dark");
  }, [state.theme]);

  // Browsers only allow sound after a tap, so wake the audio engine on the first one.
  useEffect(() => {
    const unlock = () => void getAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // Bell + notification the minute a new schedule item begins.
  const startedId = timeline.started?.id ?? null;
  const lastStarted = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const previous = lastStarted.current;
    lastStarted.current = startedId;
    const item = timeline.started;
    if (previous === undefined || previous === startedId || !item) return;
    if (Math.floor(nowSec / 60) !== item.start) return;
    playBell(2);
    // With background reminders on, the phone already gets this pop-up from the server.
    if (!isPushActive()) notify(`Waktunya: ${item.title}`, item.note ?? `Jam ${formatTime(item.start)} ya sayang ❤️`);
    toast(`${item.emoji} Waktunya ${item.title}`, { description: item.note ?? "Semangat ya sayang ❤️" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedId]);

  // Game timer finished.
  const gameOver = state.gameEnd !== null && nowMs >= state.gameEnd;
  useEffect(() => {
    if (!gameOver) return;
    update((s) => ({ ...s, gameEnd: null }));
    playBell(3);
    notify("Waktu main game habis 🎮", "Udah 60 menit, jangan lama-lama ya sayang");
    toast("🎮 Waktu main game habis", { description: "Udah 60 menit, yuk lanjut kegiatan berikutnya" });
  }, [gameOver, update]);

  const setDay = (patch: Partial<LoveState["day"]>) => update((s) => ({ ...s, day: { ...s.day, ...patch } }));

  const handlers: ScheduleHandlers = {
    onToggle: (id) => {
      const checking = !day.done.includes(id);
      const done = checking ? [...day.done, id] : day.done.filter((d) => d !== id);
      const after = dayStats({ ...day, done }, state.kuliah);
      setDay({ done });
      if (!checking) return;
      playTick();
      setBurst((b) => b + 1);
      setNoteIdx((n) => randomNote(n));
      if (after.reached && !stats.reached) {
        toast.success("Target hari ini tercapai! 🎉", { description: "Bonus +20 Love Points buat kamu" });
      }
    },
    onHome: (which) => {
      setDay(which === "afternoon" ? { homeAfternoon: true } : { homeNight: true });
      playTick();
      setBurst((b) => b + 1);
      toast(HOME_MESSAGE);
    },
    onNightMode: (on) => setDay({ nightMode: on }),
    onActivity: (activity) => setDay({ activity: day.activity === activity ? null : activity }),
    onGameStart: () => {
      getAudio();
      update((s) => ({ ...s, gameEnd: Date.now() + 60 * 60 * 1000 }));
    },
    onGameStop: () => update((s) => ({ ...s, gameEnd: null })),
    onKuliah: (dayKey, patch) =>
      update((s) => {
        const entry = s.kuliah[dayKey] ?? { matkul: "", start: "13:00", end: "15:00" };
        return { ...s, kuliah: { ...s.kuliah, [dayKey]: { ...entry, ...patch } } };
      }),
  };

  const enableNotif = () => {
    playBell(1);
    if (typeof Notification === "undefined") {
      toast("Browser ini belum bisa notifikasi, tapi bel tetap bunyi ya");
      return;
    }
    if (Notification.permission === "granted") {
      setNotifOn(true);
      toast("Pengingat sudah aktif 🔔");
      return;
    }
    void Notification.requestPermission().then((p) => {
      setNotifOn(p === "granted");
      toast(p === "granted" ? "Pengingat aktif 🔔" : "Notifikasi belum diizinkan di browser ini");
    });
  };

  const sendReport = () => {
    const moodLabel = MOODS.find((m) => m.id === day.mood)?.label ?? null;
    const text = buildReport({ dateLabel, stats, day, moodLabel, streak, points });
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const copied = navigator.clipboard?.writeText(text);
    if (copied) {
      copied
        .then(() => toast.success("Laporan disalin, tinggal kirim di WhatsApp"))
        .catch(() => toast("Laporan dibuka di WhatsApp"));
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const redeem = (rewardId: string) => {
    const reward = REWARDS.find((r) => r.id === rewardId);
    if (!reward || points < reward.cost) return;
    update((s) => ({
      ...s,
      spentPoints: s.spentPoints + reward.cost,
      coupons: [...s.coupons, { id: String(Date.now()), name: reward.name, date: today, used: false }],
    }));
    setBurst((b) => b + 1);
    toast.success(`${reward.emoji} ${reward.name} jadi milikmu!`);
  };

  const current = timeline.current;
  const resting = !timeline.started;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-16 pt-5">
      <HeartBurst burst={burst} />

      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0">
          <h1 className="text-[1.45rem] font-bold leading-tight tracking-tight">{APP_TITLE}</h1>
          <p className="font-hand text-xl text-muted-foreground">{dateLabel}</p>
          <OfflineBadge />
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={notifOn ? "Pengingat aktif" : "Aktifkan pengingat"}
            onClick={enableNotif}
          >
            {notifOn ? <BellRing className="text-primary" /> : <Bell />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={state.theme === "dark" ? "Mode terang" : "Mode gelap"}
            onClick={() => update((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))}
          >
            {state.theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      <div className="mt-3 border-t-2 border-dashed border-border" />

      <HeaderCard
        now={now}
        photo={state.photo}
        mood={day.mood}
        onPhoto={(photo) => update((s) => ({ ...s, photo }))}
        onMood={(id) => setDay({ mood: day.mood === id ? null : id })}
      />

      <section aria-label="Love note" className="tape mt-8 -rotate-1 rounded-sm rounded-br-3xl bg-note-yellow px-5 pb-4 pt-5 shadow-note">
        <p key={noteIdx} className="pop-in font-hand text-[1.65rem] leading-tight" data-testid="love-note">
          {LOVE_NOTES[noteIdx] ?? LOVE_NOTES[0]}
        </p>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-hand text-lg text-muted-foreground">— dari aku, buat kamu</span>
          <button
            type="button"
            className="flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-primary hover:bg-card/60"
            onClick={() => setNoteIdx((n) => randomNote(n))}
          >
            <Heart className="size-3.5 fill-primary" /> lagi dong
          </button>
        </div>
      </section>

      <section aria-label="Sedang berlangsung" className="mt-7 rotate-[0.6deg] rounded-3xl border-2 border-dashed border-primary bg-card p-4 shadow-note">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Sedang berlangsung</p>
        {current ? (
          <>
            <h2 className="mt-1 text-2xl font-semibold leading-tight" data-testid="current-title">
              <span aria-hidden>{current.emoji}</span> {current.title}
            </h2>
            <p className="font-hand text-xl text-muted-foreground">{formatRange(current)}</p>
            {current.note && <p className="mt-1 font-hand text-2xl leading-snug text-primary">“{current.note}”</p>}
          </>
        ) : (
          <>
            <h2 className="mt-1 text-2xl font-semibold leading-tight" data-testid="current-title">
              {resting ? "😴 Waktunya bobo" : "🌿 Jeda santai"}
            </h2>
            <p className="font-hand text-xl text-muted-foreground">
              {resting ? "istirahat yang nyenyak ya sayang" : "napas dulu sebentar sebelum lanjut"}
            </p>
          </>
        )}
        {timeline.next && (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 border-t border-dashed border-border pt-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Berikutnya</p>
              <p className="truncate font-semibold">
                {formatTime(timeline.next.start)} · {timeline.next.title}
              </p>
            </div>
            <p className="font-serif text-3xl font-medium tabular-nums text-primary" data-testid="countdown" aria-label="Hitung mundur">
              {formatCountdown(timeline.secondsUntilNext)}
            </p>
          </div>
        )}
      </section>

      <section aria-label="Progres hari ini" className="mt-7">
        <div className="grid grid-cols-2 gap-3">
          <div className="-rotate-1 rounded-2xl bg-note-pink p-3 shadow-note">
            <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide">
              <Flame className="size-4 text-primary" /> Daily streak
            </p>
            <p className="font-serif text-3xl font-semibold" data-testid="streak">
              {streak} <span className="font-hand text-xl font-normal">hari</span>
            </p>
          </div>
          <div className="rotate-1 rounded-2xl bg-note-green p-3 shadow-note">
            <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide">
              <Heart className="size-4 fill-primary text-primary" /> Love points
            </p>
            <p className="font-serif text-3xl font-semibold" data-testid="points">
              {points}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Jadwal hari ini</h2>
            <p className="font-hand text-xl text-muted-foreground" data-testid="progress">
              {stats.doneCount} dari {stats.activeCount} selesai
            </p>
          </div>
          <div
            className="mt-2 h-3 overflow-hidden rounded-full border border-dashed border-border bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.percent}
            aria-label="Progres jadwal"
          >
            <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${stats.percent}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Target harian: {stats.target} kegiatan {stats.reached ? "— tercapai 🎉" : ""}
          </p>
        </div>
        <div className="mt-3">
          <Rewards
            points={points}
            coupons={state.coupons}
            onRedeem={redeem}
            onUse={(id) => {
              update((s) => ({ ...s, coupons: s.coupons.map((c) => (c.id === id ? { ...c, used: true } : c)) }));
              toast("Kupon dipakai. Tagih ke aku ya 😚");
            }}
          />
        </div>
      </section>

      <ScheduleList
        items={stats.items}
        state={state}
        currentId={current?.id ?? null}
        nowMs={nowMs}
        todayKuliahKey={String(now.getDay())}
        handlers={handlers}
      />

      <section aria-label="Jurnal hari ini" className="tape mt-9 rotate-[0.5deg] rounded-sm rounded-bl-3xl bg-note-blue px-4 pb-4 pt-6 shadow-note">
        <h2 className="text-xl font-semibold">Jurnal singkat</h2>
        <label htmlFor="journal" className="font-hand text-xl text-muted-foreground">
          cerita dikit dong, hari ini gimana?
        </label>
        <Textarea
          id="journal"
          rows={4}
          value={day.journal}
          onChange={(e) => setDay({ journal: e.target.value })}
          placeholder="Tulis di sini…"
          className="mt-2 border-dashed bg-card font-hand text-xl leading-snug md:text-xl"
        />
        <Button className="mt-3 w-full rounded-full" size="lg" onClick={sendReport}>
          <Send /> Kirim Laporan Hari Ini
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Rangkuman disalin dan WhatsApp dibuka, tinggal pilih kontaknya.
        </p>
      </section>

      <PushCard kuliah={state.kuliah} nightModeDate={day.nightMode ? day.date : null} />
    </main>
  );
}
