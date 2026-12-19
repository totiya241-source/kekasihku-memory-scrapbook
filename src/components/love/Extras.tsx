import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CloudRain, Guitar, Heart, Home, Pause, Play, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HOME_MESSAGE } from "@/lib/love-content";
import { formatCountdown, KULIAH_DAYS, type KuliahEntry, type KuliahWeek } from "@/lib/schedule";
import { AmbientPlayer, type AmbientMode } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** Small hearts floating up the screen; a new `burst` number plays it again. */
export function HeartBurst({ burst }: { burst: number }) {
  const hearts = useMemo(
    () =>
      Array.from({ length: 14 }, (_, id) => ({
        id,
        left: 6 + Math.random() * 88,
        delay: Math.random() * 0.4,
        size: 14 + Math.random() * 16,
        drift: (Math.random() - 0.5) * 90,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst],
  );
  if (burst === 0) return null;
  return (
    <div key={burst} aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {hearts.map((h) => (
        <Heart
          key={h.id}
          className="heart-float absolute bottom-20 fill-primary text-primary"
          style={
            {
              left: `${h.left}%`,
              width: h.size,
              height: h.size,
              animationDelay: `${h.delay}s`,
              "--drift": `${h.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function GameTimer({
  gameEnd,
  nowMs,
  onStart,
  onStop,
}: {
  gameEnd: number | null;
  nowMs: number;
  onStart: () => void;
  onStop: () => void;
}) {
  const remaining = gameEnd === null ? null : Math.max(0, Math.ceil((gameEnd - nowMs) / 1000));
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border bg-note-blue/60 px-3 py-2">
      <Timer className="size-4 shrink-0 text-primary" />
      {remaining === null ? (
        <>
          <span className="min-w-0 flex-1 text-sm">Game timer 60 menit</span>
          <Button size="sm" className="rounded-full" onClick={onStart}>
            Mulai main
          </Button>
        </>
      ) : (
        <>
          <span className="min-w-0 flex-1 text-sm">
            Sisa main{" "}
            <span className="font-serif text-lg font-semibold tabular-nums" data-testid="game-remaining">
              {formatCountdown(remaining)}
            </span>
          </span>
          <Button size="sm" variant="outline" className="rounded-full" onClick={onStop}>
            Udahan
          </Button>
        </>
      )}
    </div>
  );
}

export function KuliahEditor({
  kuliah,
  todayKey,
  onChange,
}: {
  kuliah: KuliahWeek;
  todayKey: string;
  onChange: (day: string, patch: Partial<KuliahEntry>) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <Button size="sm" variant="outline" className="rounded-full" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Tutup jadwal kuliah" : "Atur jadwal kuliah"}
      </Button>
      {open && (
        <ul className="mt-3 space-y-2 rounded-xl border border-dashed border-border bg-note-green/50 p-3">
          {KULIAH_DAYS.map((d) => {
            const entry = kuliah[d.key] ?? { matkul: "", start: "13:00", end: "15:00" };
            return (
              <li key={d.key} className="grid grid-cols-[3.4rem_minmax(0,1fr)] items-center gap-2">
                <span className={cn("font-hand text-lg", d.key === todayKey && "font-bold text-primary")}>{d.label}</span>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-1.5">
                  <Input
                    aria-label={`Mata kuliah ${d.label}`}
                    placeholder="Mata kuliah"
                    value={entry.matkul}
                    onChange={(e) => onChange(d.key, { matkul: e.target.value })}
                    className="h-9 bg-card"
                  />
                  <Input
                    aria-label={`Jam mulai ${d.label}`}
                    type="time"
                    value={entry.start}
                    onChange={(e) => onChange(d.key, { start: e.target.value })}
                    className="h-9 w-[5.6rem] bg-card px-2"
                  />
                  <Input
                    aria-label={`Jam selesai ${d.label}`}
                    type="time"
                    value={entry.end}
                    onChange={(e) => onChange(d.key, { end: e.target.value })}
                    className="h-9 w-[5.6rem] bg-card px-2"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function HomeButton({ arrived, onArrive }: { arrived: boolean; onArrive: () => void }) {
  if (arrived) {
    return (
      <p className="pop-in mt-3 rounded-xl bg-note-pink px-3 py-2 font-hand text-xl leading-snug" role="status">
        {HOME_MESSAGE}
      </p>
    );
  }
  return (
    <Button className="mt-3 rounded-full" onClick={onArrive}>
      <Home /> Sudah Sampai Rumah
    </Button>
  );
}

const AMBIENT: readonly { id: AmbientMode; label: string; icon: typeof Guitar }[] = [
  { id: "akustik", label: "Akustik lembut", icon: Guitar },
  { id: "hujan", label: "Hujan pelan", icon: CloudRain },
];

/** Ambient sound made in the browser, so there is no audio link that could break. */
export function AmbientMini() {
  const player = useRef<AmbientPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<AmbientMode>("akustik");
  const [volume, setVolume] = useState(0.35);

  useEffect(() => () => player.current?.stop(), []);

  const start = (m: AmbientMode) => {
    player.current ??= new AmbientPlayer();
    setPlaying(player.current.start(m, volume));
  };
  const toggle = () => {
    if (playing) {
      player.current?.stop();
      setPlaying(false);
    } else start(mode);
  };

  return (
    <div className="mt-3 rounded-xl border border-dashed border-border bg-note-yellow/60 p-3">
      <div className="flex items-center gap-2">
        <Button size="icon" className="shrink-0 rounded-full" aria-label={playing ? "Jeda musik" : "Putar musik"} onClick={toggle}>
          {playing ? <Pause /> : <Play />}
        </Button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">Musik teman fokus</p>
          <p className="truncate font-hand text-base text-muted-foreground">
            {playing ? "lagi diputar pelan-pelan…" : "pencet play buat nemenin kamu"}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {AMBIENT.map((a) => (
          <Button
            key={a.id}
            size="sm"
            variant={mode === a.id ? "secondary" : "ghost"}
            className="rounded-full"
            aria-pressed={mode === a.id}
            onClick={() => {
              setMode(a.id);
              if (playing) start(a.id);
            }}
          >
            <a.icon /> {a.label}
          </Button>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={0.8}
        step={0.05}
        value={volume}
        aria-label="Volume musik"
        className="mt-2 w-full accent-primary"
        onChange={(e) => {
          const v = Number(e.target.value);
          setVolume(v);
          player.current?.setVolume(v);
        }}
      />
    </div>
  );
}
