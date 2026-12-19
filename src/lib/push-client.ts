// Browser side of background reminders. Call these only after mount (they read window/navigator).
const WORKER_PATH = "/push-sw.js";
const WORKER_SCOPE = "/push/";

export type PushSupport = "ok" | "ios-install" | "framed" | "unsupported";

export function pushSupport(): PushSupport {
  const hasApi = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!hasApi) {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    return ios && !standalone ? "ios-install" : "unsupported";
  }
  try {
    if (window.self !== window.top) return "framed";
  } catch {
    return "framed";
  }
  return "ok";
}

let active = false;
/** True once this device has a live push subscription, so the page skips its own duplicate pop-up. */
export const isPushActive = () => active;

function withTimeout<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error(`${what}: tidak ada jawaban setelah ${ms / 1000} detik`)), ms)),
  ]);
}

/** Must be the first thing a tap does: iOS refuses the prompt once the tap has waited on anything else. */
export function requestNotificationPermission(): Promise<NotificationPermission> {
  return new Promise((resolve, reject) => {
    try {
      // Older Safari only supports the callback form and returns nothing.
      const answer = Notification.requestPermission(resolve) as Promise<NotificationPermission> | undefined;
      if (answer) answer.then(resolve, reject);
    } catch (error) {
      reject(error);
    }
  });
}

/** Registers the push worker and waits until it is active. Safe to call early so the tap finds it ready. */
export async function prepareWorker(): Promise<ServiceWorkerRegistration> {
  const reg = await withTimeout(navigator.serviceWorker.register(WORKER_PATH, { scope: WORKER_SCOPE }), 15_000, `Pendaftaran ${WORKER_PATH}`);
  if (!reg.active) {
    const worker = reg.installing ?? reg.waiting;
    if (worker) {
      await withTimeout(
        new Promise<void>((resolve, reject) => {
          const check = () => {
            if (worker.state === "activated") resolve();
            else if (worker.state === "redundant") reject(new Error(`${WORKER_PATH} gagal dipasang (state: redundant)`));
          };
          worker.addEventListener("statechange", check);
          check();
        }),
        15_000,
        `Aktivasi ${WORKER_PATH}`,
      );
    }
  }
  if (!reg.active) throw new Error(`${WORKER_PATH} terdaftar tapi belum aktif`);
  if (!reg.pushManager) throw new Error("pushManager tidak tersedia di service worker ini");
  return reg;
}

export async function existingSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "ok" || Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.getRegistration(WORKER_SCOPE);
  const sub = (await reg?.pushManager.getSubscription()) ?? null;
  active = sub !== null;
  return sub;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

export async function subscribePush(publicKey: string): Promise<PushSubscription> {
  if (!publicKey) throw new Error("Kunci publik VAPID kosong");
  const reg = await prepareWorker();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    // Some browsers never answer when their push service is unreachable; do not leave the button stuck.
    (await withTimeout(
      reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }),
      20_000,
      "pushManager.subscribe",
    ));
  active = true;
  return sub;
}

export function subscriptionKeys(sub: PushSubscription): { endpoint: string; p256dh: string; auth: string } | null {
  const json = sub.toJSON();
  const p256dh = json.keys?.["p256dh"];
  const auth = json.keys?.["auth"];
  if (!json.endpoint || !p256dh || !auth) return null;
  return { endpoint: json.endpoint, p256dh, auth };
}
