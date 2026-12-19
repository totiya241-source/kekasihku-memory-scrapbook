import { useEffect, useState } from "react";
import { Cloud, CloudOff } from "lucide-react";

import { cn } from "@/lib/utils";

/** Tells her the journal is kept on the device, and when there is no internet. */
export function OfflineBadge() {
  // Read after mount only, so the server-rendered page matches.
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  if (online === null) return null;
  return (
    <p
      role="status"
      data-testid="offline-badge"
      className={cn(
        "mt-1.5 inline-flex -rotate-1 items-center gap-1.5 rounded-full border border-dashed px-2.5 py-0.5 text-xs font-semibold",
        online ? "border-border bg-note-green/60 text-muted-foreground" : "border-primary bg-note-yellow text-foreground",
      )}
    >
      {online ? <Cloud className="size-3.5" /> : <CloudOff className="size-3.5 text-primary" />}
      {online ? "Online · tersimpan di perangkat" : "Tersimpan Offline ✓"}
    </p>
  );
}
