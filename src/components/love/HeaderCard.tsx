import { useRef } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";

import { MOODS } from "@/lib/love-content";
import { greeting } from "@/lib/schedule";
import { cn } from "@/lib/utils";

function DefaultPhoto() {
  return (
    <svg viewBox="0 0 120 120" className="size-full bg-note-pink" role="img" aria-label="Gambar dua hati">
      <circle cx="94" cy="24" r="10" className="fill-note-yellow" />
      <path
        d="M46 88C22 72 18 54 26 44c6-8 16-7 20 2 4-9 14-10 20-2 8 10 4 28-20 44z"
        className="fill-primary"
        opacity="0.9"
      />
      <path
        d="M82 96C66 85 63 73 68 66c4-5 11-5 14 1 3-6 10-6 14-1 5 7 2 19-14 30z"
        className="fill-card stroke-primary"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M14 104c18-6 34-6 50 0s30 6 44 0" className="stroke-primary" fill="none" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
    </svg>
  );
}

function fileToSmallDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("decode"));
      img.onload = () => {
        const max = 520;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const c = canvas.getContext("2d");
        if (!c) return reject(new Error("canvas"));
        c.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function HeaderCard({
  now,
  photo,
  mood,
  onPhoto,
  onMood,
}: {
  now: Date;
  photo: string | null;
  mood: string | null;
  onPhoto: (dataUrl: string) => void;
  onMood: (id: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  return (
    <section aria-label="Sapaan" className="mt-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="min-w-0 pt-2">
          <p className="font-hand text-2xl leading-none text-primary">hai kamu,</p>
          <h2 className="mt-1 text-[1.7rem] font-semibold leading-tight">{greeting(now.getHours())}</h2>
          <p className="mt-3 font-serif text-4xl font-medium tabular-nums tracking-tight" data-testid="clock">
            {clock}
          </p>
        </div>

        <figure className="tape w-[7.6rem] shrink-0 rotate-2 rounded-xs bg-polaroid p-2 pb-1 shadow-note">
          <div className="aspect-square overflow-hidden rounded-xs">
            {photo ? <img src={photo} alt="Foto kita" className="size-full object-cover" /> : <DefaultPhoto />}
          </div>
          <figcaption className="flex items-center justify-between gap-1 pt-1">
            <span className="font-hand text-lg leading-none text-polaroid-foreground">kita ♡</span>
            <button
              type="button"
              aria-label="Ganti foto"
              className="rounded-full p-1.5 text-polaroid-foreground/70 transition-colors hover:text-primary"
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="size-4" />
            </button>
          </figcaption>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              fileToSmallDataUrl(file)
                .then(onPhoto)
                .catch(() => toast.error("Fotonya belum bisa dibuka, coba foto lain ya"));
            }}
          />
        </figure>
      </div>

      <div className="mt-5">
        <p className="font-hand text-xl">Lagi ngerasa gimana hari ini?</p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Mood check-in">
          {MOODS.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={mood === m.id}
              onClick={() => onMood(m.id)}
              className={cn(
                "rounded-full border border-dashed px-3 py-1.5 text-sm font-semibold transition-all",
                i % 2 === 0 ? "-rotate-1" : "rotate-1",
                mood === m.id
                  ? "border-primary bg-primary text-primary-foreground shadow-note"
                  : "border-border bg-card hover:bg-accent",
              )}
            >
              <span aria-hidden>{m.emoji}</span> {m.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
