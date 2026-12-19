import { Gift } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { REWARDS } from "@/lib/love-content";
import type { Coupon } from "@/lib/schedule";

export function Rewards({
  points,
  coupons,
  onRedeem,
  onUse,
}: {
  points: number;
  coupons: Coupon[];
  onRedeem: (rewardId: string) => void;
  onUse: (couponId: string) => void;
}) {
  const mine = coupons.filter((c) => !c.used);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full rounded-full border-dashed bg-card">
          <Gift /> Tukar Poin Hadiah
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[88vh] max-w-sm overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">Tukar Poin Hadiah</DialogTitle>
          <DialogDescription>
            Kamu punya <span className="font-bold text-primary">{points} Love Points</span>. Pilih kupon yang kamu mau ya.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {REWARDS.map((r, i) => (
            <li
              key={r.id}
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-dashed border-border p-3 ${
                ["bg-note-yellow", "bg-note-pink", "bg-note-green"][i % 3] ?? ""
              }`}
            >
              <div className="min-w-0">
                <p className="font-semibold leading-snug">
                  <span aria-hidden>{r.emoji}</span> {r.name}
                </p>
                <p className="font-hand text-lg text-muted-foreground">{r.cost} poin</p>
              </div>
              <Button size="sm" className="rounded-full" disabled={points < r.cost} onClick={() => onRedeem(r.id)}>
                Tukar
              </Button>
            </li>
          ))}
        </ul>
        <div className="border-t border-dashed border-border pt-3">
          <h3 className="text-lg font-semibold">Kupon milikku</h3>
          {mine.length === 0 ? (
            <p className="font-hand text-lg text-muted-foreground">Belum ada kupon. Yuk kumpulin poinnya dulu!</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {mine.map((c) => (
                <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
                  <span className="min-w-0">{c.name}</span>
                  <Button size="sm" variant="secondary" className="rounded-full" onClick={() => onUse(c.id)}>
                    Pakai
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
