"use server";

import { needDevice } from "@/lib/guard";
import { bindIdentity } from "@/lib/identity";
import { saveSub, type PushSub } from "@/lib/push";

export async function bind(room: string, name: string): Promise<"ok" | "invalid" | "taken" | "already_bound"> {
  const { c, deviceId } = await needDevice();
  return bindIdentity(c, deviceId, String(room).slice(0, 5), String(name).slice(0, 20));
}

export async function saveSubscription(sub: PushSub): Promise<void> {
  const { c, deviceId } = await needDevice();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return;
  await saveSub(c, deviceId, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
}
