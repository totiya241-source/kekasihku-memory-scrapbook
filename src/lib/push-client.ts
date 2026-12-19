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

async function activeRegistration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.register(WORKER_PATH, { scope: WORKER_SCOPE });
  if (reg.active) return reg;
  const worker = reg.installing ?? reg.waiting;
  if (!worker) return reg;
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === "activated") resolve();
      else if (worker.state === "redundant") reject(new Error("push worker failed to install"));
    };
    worker.addEventListener("statechange", check);
    check();
  });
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
  const reg = await activeRegistration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await Promise.race([
      reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }),
      // Some browsers never answer when their push service is unreachable; do not leave the button stuck.
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("push subscribe timed out")), 20_000)),
    ]));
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
