// Server-only: stores push subscriptions and sends Web Push messages.
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { p256 } from "@noble/curves/nist.js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { dueItems, kuliahSchema, pushMessage, wibClock, type PushMessage, type PushSettings } from "./push-schedule";

const SUBJECT = "https://kekasihku-memory-scrapbook.lovable.app";
// Only real browser push services are ever called, so a made-up address cannot aim the server elsewhere.
const PUSH_HOSTS = ["fcm.googleapis.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com"];

export function isPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// The VAPID key pair is derived from the VAPID_SEED secret, so only one random secret is stored.
async function vapidKeys() {
  const seed = process.env["VAPID_SEED"];
  if (!seed) throw new Error("VAPID_SEED is not set");
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)));
  return { subject: SUBJECT, publicKey: b64url(p256.getPublicKey(d, false)), privateKey: b64url(d) };
}

export async function vapidPublicKey(): Promise<string> {
  return (await vapidKeys()).publicKey;
}

interface Target {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Returns the push service's HTTP status (404/410 = the device unsubscribed). */
async function sendPush(target: Target, message: PushMessage): Promise<number> {
  const init = await buildPushPayload(
    { data: { ...message }, options: { ttl: 600, urgency: "high" } },
    { endpoint: target.endpoint, expirationTime: null, keys: { p256dh: target.p256dh, auth: target.auth } },
    await vapidKeys(),
  );
  const res = await fetch(target.endpoint, init);
  return res.status;
}

const gone = (status: number) => status === 404 || status === 410;

export async function saveSubscription(input: Target & PushSettings): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error, status } = await supabaseAdmin.from("push_subscriptions").upsert(
    {
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      kuliah: input.kuliah as Record<string, { matkul: string; start: string; end: string }>,
      night_mode_date: input.nightModeDate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (!error) return { ok: true };
  console.error("saveSubscription", status, error.message);
  // Shown as-is on the device so the owner can see exactly what failed.
  return { ok: false, error: `HTTP ${status}${error.code ? ` (${error.code})` : ""}: ${error.message}` };
}

export type TestResult = { ok: true } | { ok: false; reason: "unknown-device" | "expired" | "failed" };

export async function sendTest(endpoint: string, delayMs: number): Promise<TestResult> {
  const { data: sub } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("endpoint", endpoint)
    .maybeSingle();
  if (!sub) return { ok: false, reason: "unknown-device" };
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  try {
    const status = await sendPush(sub, {
      title: "🔔 Tes notifikasi berhasil",
      body: "Pengingat jadwal bakal masuk ke sini walau aplikasinya ditutup. Semangat ya sayang ❤️",
      tag: "tes",
    });
    if (gone(status)) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
      return { ok: false, reason: "expired" };
    }
    if (status >= 300) {
      console.error("sendTest push status", status);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  } catch (error) {
    console.error("sendTest", error);
    return { ok: false, reason: "failed" };
  }
}

/** One scheduler tick: sends every reminder that is due now, at most once per device, day and item. */
export async function deliverDue(now: Date): Promise<{ devices: number; sent: number }> {
  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth, kuliah, night_mode_date")
    .order("id")
    .limit(500);
  if (error) throw new Error(error.message);
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (sub) => {
      const kuliah = kuliahSchema.safeParse(sub.kuliah);
      const due = dueItems({ kuliah: kuliah.success ? kuliah.data : {}, nightModeDate: sub.night_mode_date }, now);
      for (const item of due.items) {
        const claim = { subscription_id: sub.id, day: due.day, item_id: item.id };
        // The unique (device, day, item) row is the lock: whoever inserts it sends, everyone else skips.
        const { error: taken } = await supabaseAdmin.from("push_deliveries").insert(claim);
        if (taken) continue;
        let status = 0;
        try {
          status = await sendPush(sub, pushMessage(item));
        } catch (e) {
          console.error("push send", e);
        }
        if (gone(status)) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
          return;
        }
        if (status >= 200 && status < 300) {
          sent += 1;
          await supabaseAdmin.from("push_deliveries").update({ status }).match(claim);
        } else {
          // Release the lock so the next check retries while the item is still within its window.
          await supabaseAdmin.from("push_deliveries").delete().match(claim);
        }
      }
    }),
  );
  if (wibClock(now).minute % 60 === 30) {
    const cutoff = new Date(now.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);
    await supabaseAdmin.from("push_deliveries").delete().lt("day", cutoff);
  }
  return { devices: subs?.length ?? 0, sent };
}
