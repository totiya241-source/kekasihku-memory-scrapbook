import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  existingSubscription,
  prepareWorker,
  pushSupport,
  requestNotificationPermission,
  subscribePush,
  subscriptionKeys,
  type PushSupport,
} from "@/lib/push-client";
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

const describe = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e));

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

  const publicKey = useRef<string | null>(null);

  useEffect(() => {
    void existingSubscription()
      .then(setSub)
      .catch(() => setSub(null));
    // Fetch the key and wake the worker ahead of time, so the tap itself only has to ask permission and subscribe.
    void getKey()
      .then((r) => {
        publicKey.current = r.publicKey;
      })
      .catch(() => {});
    if (pushSupport() === "ok") void prepareWorker().catch(() => {});
  }, [getKey]);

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
    let step = "izin notifikasi (Notification.requestPermission)";
    try {
      // First thing after the tap, before any network call: iOS drops the prompt otherwise.
      const permission = await requestNotificationPermission();
      if (permission === "denied") {
        setError("Izin notifikasi diblokir di browser ini (Notification.permission = \"denied\"). Buka pengaturan situs → Notifikasi → pilih \"Izinkan\", lalu tekan tombol ini lagi.");
        return;
      }
      if (permission !== "granted") {
        setError(`Izin notifikasi belum diberikan (Notification.permission = "${permission}"). Tekan tombol ini lagi lalu pilih "Izinkan" ya.`);
        return;
      }
      step = "ambil kunci publik VAPID";
      const key = publicKey.current ?? (await getKey()).publicKey;
      if (!key) throw new Error("Server mengembalikan kunci publik VAPID kosong");
      publicKey.current = key;
      step = "service worker (/push-sw.js)";
      await prepareWorker();
      step = "langganan push (pushManager.subscribe)";
      const created = await subscribePush(key);
      step = "simpan perangkat ke server";
      const keys = subscriptionKeys(created);
      if (!keys) throw new Error("Langganan push tidak berisi endpoint / kunci p256dh / auth");
      const saved = await save({ data: { ...keys, ...settings.current } });
      if (!saved.ok) throw new Error(saved.error);
      setSub(created);
      toast.success("Notifikasi latar belakang aktif 🔔", { description: "Pengingat bakal masuk walau aplikasinya ditutup" });
    } catch (e) {
      setError(`Gagal di tahap: ${step}\n${describe(e)}`);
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
    } catch (e) {
      setError(`${TEST_ERRORS.failed}\n${describe(e)}`);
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
        <p role="alert" className="mt-3 whitespace-pre-line break-words rounded-xl border border-dashed border-destructive bg-card px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="mt-2 text-center text-xs text-muted-foreground">Jam pengingat mengikuti WIB, termasuk jadwal kuliah dan mode izin nongki malam.</p>
    </section>
  );
}
