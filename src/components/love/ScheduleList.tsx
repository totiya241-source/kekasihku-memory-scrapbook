import { ACTIVITIES } from "@/lib/love-content";
import { formatRange, type DayItem, type KuliahEntry, type LoveState } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";

import { AmbientMini, GameTimer, HomeButton, KuliahEditor } from "./Extras";

export interface ScheduleHandlers {
  onToggle: (id: string) => void;
  onHome: (which: "afternoon" | "night") => void;
  onNightMode: (on: boolean) => void;
  onActivity: (activity: string) => void;
  onGameStart: () => void;
  onGameStop: () => void;
  onKuliah: (day: string, patch: Partial<KuliahEntry>) => void;
}

const TILT = ["-rotate-[0.5deg]", "rotate-[0.4deg]", "rotate-0"] as const;
const TAB = ["bg-note-yellow", "bg-note-pink", "bg-note-blue", "bg-note-green"] as const;

function HandCheck() {
  return (
    <svg viewBox="0 0 24 24" className="check-draw size-6 text-primary" fill="none" aria-hidden>
      <path d="M4 13.5c2 1.2 3.4 2.9 4.6 5 2.8-6 6.4-10.4 11.6-14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ScheduleList({
  items,
  state,
  currentId,
  nowMs,
  todayKuliahKey,
  handlers,
}: {
  items: DayItem[];
  state: LoveState;
  currentId: string | null;
  nowMs: number;
  todayKuliahKey: string;
  handlers: ScheduleHandlers;
}) {
  const { day } = state;
  return (
    <ol className="mt-4 space-y-3">
      {items.map((item, i) => {
        const done = item.active && day.done.includes(item.id);
        const isCurrent = item.id === currentId;
        return (
          <li
            key={item.id}
            data-testid={`item-${item.id}`}
            className={cn(
              "relative overflow-hidden rounded-2xl border border-dashed bg-card py-3 pl-5 pr-3 shadow-note",
              TILT[i % TILT.length],
              isCurrent ? "border-primary" : "border-border",
              !item.active && "opacity-75",
            )}
          >
            <span aria-hidden className={cn("absolute inset-y-0 left-0 w-2", TAB[i % TAB.length])} />
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={`Selesai: ${item.title}`}
                disabled={!item.active}
                onClick={() => handlers.onToggle(item.id)}
                className={cn(
                  "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-[40%_60%_55%_45%] border-2 transition-colors",
                  done ? "border-primary bg-note-pink" : "border-foreground/40 bg-background hover:border-primary",
                  !item.active && "cursor-not-allowed opacity-50",
                )}
              >
                {done && <HandCheck />}
              </button>

              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 font-hand text-xl leading-none text-muted-foreground">
                  <span>{formatRange(item)}</span>
                  {isCurrent && (
                    <span className="rounded-full bg-primary px-2 py-0.5 font-sans text-[0.68rem] font-bold uppercase tracking-wide text-primary-foreground">
                      sekarang
                    </span>
                  )}
                </p>
                <h3
                  className={cn(
                    "mt-1 text-lg font-semibold leading-snug",
                    done && "text-muted-foreground line-through decoration-primary decoration-wavy decoration-2",
                  )}
                >
                  <span aria-hidden>{item.emoji}</span> {item.title}
                </h3>
                {item.note && <p className="mt-1 font-hand text-xl leading-snug text-primary">“{item.note}”</p>}

                {item.kind === "game" && (
                  <GameTimer gameEnd={state.gameEnd} nowMs={nowMs} onStart={handlers.onGameStart} onStop={handlers.onGameStop} />
                )}

                {item.kind === "kuliah" && (
                  <KuliahEditor kuliah={state.kuliah} todayKey={todayKuliahKey} onChange={handlers.onKuliah} />
                )}

                {item.kind === "home" && (
                  <HomeButton arrived={day.homeAfternoon} onArrive={() => handlers.onHome("afternoon")} />
                )}

                {item.kind === "free" && (
                  <>
                    <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Pilih kegiatan waktu bebas">
                      {ACTIVITIES.map((a) => (
                        <button
                          key={a}
                          type="button"
                          aria-pressed={day.activity === a}
                          onClick={() => handlers.onActivity(a)}
                          className={cn(
                            "rounded-full border border-dashed px-3 py-1 text-sm font-semibold transition-colors",
                            day.activity === a
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background hover:bg-accent",
                          )}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                    <AmbientMini />
                  </>
                )}

                {item.kind === "night" && (
                  <>
                    <label className="mt-3 flex items-center gap-3 rounded-xl border border-dashed border-border bg-note-blue/60 px-3 py-2">
                      <Switch checked={day.nightMode} onCheckedChange={handlers.onNightMode} aria-label="Mode Izin Nongki Malam" />
                      <span className="min-w-0 text-sm font-semibold">Mode Izin Nongki Malam</span>
                    </label>
                    {day.nightMode && (
                      <>
                        <p className="mt-2 text-sm text-muted-foreground">Alarm tidur digeser ke batas pulang jam 23:00.</p>
                        <HomeButton arrived={day.homeNight} onArrive={() => handlers.onHome("night")} />
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
