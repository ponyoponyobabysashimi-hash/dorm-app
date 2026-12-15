"use server";

import { redirect } from "next/navigation";
import { enterCode } from "@/lib/access";
import { ready } from "@/lib/db";
import { currentDevice, limitKeyFromRequest, setDeviceCookie } from "@/lib/session";

export async function enter(f: FormData) {
  const code = String(f.get("code") ?? "").replace(/\D/g, "").slice(0, 12);
  const { key, ip } = await limitKeyFromRequest();
  const r = await enterCode(await ready(), code, key, new Date(), (await currentDevice()) ?? undefined, ip);
  if (!r.ok) redirect(`/enter?m=${r.reason}`);
  await setDeviceCookie(r.deviceId);
  redirect("/setup");
}
