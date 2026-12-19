import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { existingSubscription, pushSupport, subscribePush, subscriptionKeys, type PushSupport } from "@/lib/push-client";
import { getPushPublicKey, savePushSubscription, sendTestPush } from "@/lib/push.functions";
import type { KuliahWeek } from "@/lib/schedule";

const SUPPORT_ERRORS: Record<Exclude<PushSupport, "ok">, string> = {
  "ios-install":
    "Di iPhone, notifikasi baru bisa aktif setelah aplikasinya dipasang: buka di Safari → Bagikan → \"Tambah ke Layar Utama\", lalu buka dari ikon itu dan tekan tombol ini lagi.",
  framed: "Notifikasi nggak bisa diaktifkan dari dalam pratinjau. Buka aplikasinya langsung di tab baru atau dari alamat yang sudah dipublikasikan ya.",
  unsupported: "Browser ini belum mendukung notifikasi latar belakang. Coba pakai Chrome (Android) atau pasang ke Layar Utama (iPhone).",
};

const TEST_ERRORS = {
  "unknown-device": "Perangkat ini belum terdaftar. Tekan \"Aktifkan Notifikasi Latar Belakang\" dulu ya.",
  expired: "Izin notifikasi di perangkat ini sudah kedaluwarsa. Aktifkan lagi ya.",
  failed: "Tes gagal terkirim. Coba lagi sebentar lagi ya.",
} as const;

/** Background reminders: the phone gets a pop-up at each schedule time even when the app is closed. */
export function PushCard({ kuliah, nightModeDate }: { kuliah: KuliahWeek; nightModeDate: string | null }) {
  const getKey = useServerFn(getPushPublicKey);
  const save = useServerFn(savePushSubscription);
  const sendTest = useServerFn(sendTestPush);

  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState<"enable" | "test" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const settings = useRef({ kuliah, nightModeDate });
  settings.current = { kuliah, nightModeDate };

  useEffect(() => {
    void existingSubscription()
      .then(setSub)
      .catch(() => setSub(null));
  }, []);

  // Keep the server's copy of the class schedule and night mode in step with this device.
  const settingsKey = JSON.stringify({ kuliah, nightModeDate });
  useEffect(() => {
    const keys = sub ? subscriptionKeys(sub) : null;
    if (!keys) return;
    const id = window.setTimeout(() => {
      void save({ data: { ...keys, ...settings.current } }).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(id);
  }, [sub, settingsKey, save]);

  const enable = async () => {
    setError(null);
    const support = pushSupport();
    if (support !== "ok") {
      setError(SUPPORT_ERRORS[support]);
      return;
    }
    setBusy("enable");
    try {
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setError("Izin notifikasi diblokir di browser ini. Buka pengaturan situs → Notifikasi → pilih \"Izinkan\", lalu tekan tombol ini lagi.");
        return;
      }
      if (permission !== "granted") {
        setError("Izin notifikasi belum diberikan. Tekan tombol ini lagi lalu pilih \"Izinkan\" ya.");
        return;
      }
      const { publicKey } = await getKey();
      const created = await subscribePush(publicKey);
      const keys = subscriptionKeys(created);
      const saved = keys ? await save({ data: { ...keys, ...settings.current } }) : { ok: false };
      if (!saved.ok) {
        setError("Perangkat ini belum berhasil didaftarkan. Cek koneksi internet lalu coba lagi ya.");
        return;
      }
      setSub(created);
      toast.success("Notifikasi latar belakang aktif 🔔", { description: "Pengingat bakal masuk walau aplikasinya ditutup" });
    } catch {
      setError("Notifikasi belum berhasil diaktifkan. Pastikan ada internet dan izin notifikasi diizinkan, lalu coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setError(null);
    const keys = sub ? subscriptionKeys(sub) : null;
    if (!keys) {
      setError(TEST_ERRORS["unknown-device"]);
      return;
    }
    setBusy("test");
    toast("Tes dikirim 5 detik lagi ⏳", { description: "Boleh kunci layar atau tutup aplikasinya sekarang" });
    try {
      const result = await sendTest({ data: { endpoint: keys.endpoint } });
      if (result.ok) toast.success("Tes terkirim, cek notifikasinya ya 🔔");
      else {
        setError(TEST_ERRORS[result.reason]);
        if (result.reason !== "failed") setSub(null);
      }
    } catch {
      setError(TEST_ERRORS.failed);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-label="Notifikasi latar belakang" className="tape mt-9 -rotate-[0.5deg] rounded-sm rounded-br-3xl bg-note-pink px-4 pb-4 pt-6 shadow-note">
      <h2 className="text-xl font-semibold">Pengingat di layar kunci</h2>
      <p className="font-hand text-xl leading-snug text-muted-foreground">
        biar tiap jam jadwal, HP kamu bunyi walau aplikasinya ditutup
      </p>
      <Button className="mt-3 h-auto min-h-10 w-full whitespace-normal rounded-full py-2" onClick={enable} disabled={busy !== null}>
        {sub ? (
          <>
            <BellRing /> Notifikasi Latar Belakang Aktif ✓
          </>
        ) : (
          "Aktifkan Notifikasi Latar Belakang 🔔"
        )}
      </Button>
      <Button
        variant="outline"
        className="mt-2 h-auto min-h-10 w-full whitespace-normal rounded-full border-dashed bg-card py-2"
        onClick={test}
        disabled={busy !== null}
      >
        <Send /> Kirim Tes Notifikasi (Jeda 5 Detik)
      </Button>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-dashed border-destructive bg-card px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="mt-2 text-center text-xs text-muted-foreground">Jam pengingat mengikuti WIB, termasuk jadwal kuliah dan mode izin nongki malam.</p>
    </section>
  );
}
