"use client";
import { sb } from "./supabase";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function pushState(): Promise<PushState> {
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!supported) return isIOS() && !isInstalled() ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return (await currentSub()) && Notification.permission === "granted" ? "on" : "off";
}

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function save(sub: PushSubscription, lang: string) {
  const j = sub.toJSON();
  const { error } = await sb().rpc("save_push", {
    p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh ?? "", p_auth: j.keys?.auth ?? "", p_lang: lang,
  });
  if (error) throw new Error(error.message);
}

/** Ask permission, subscribe this phone, and save it for the signed-in player. */
export async function enablePush(lang: string): Promise<PushState> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) throw new Error("push_not_configured");
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
  await save(sub, lang);
  return "on";
}

/** Keep the saved language in step with the app (alerts are written in it). */
export async function syncPushLang(lang: string) {
  const sub = await currentSub();
  if (sub) await save(sub, lang).catch(() => {});
}

export async function disablePush() {
  const sub = await currentSub();
  if (!sub) return;
  await sb().rpc("drop_push", { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}
