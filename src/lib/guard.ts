import { redirect } from "next/navigation";
import type { Client } from "@libsql/client";
import { deviceValid } from "./access";
import { ready } from "./db";
import { getIdentity, type Identity } from "./identity";
import { currentDevice, isAdmin } from "./session";

/** 학생 화면·서버 함수 공통: 입장 안 했으면 /enter, 이름 없으면 /setup */
export async function needStudent(): Promise<{ c: Client; deviceId: string; me: Identity }> {
  const deviceId = await currentDevice(); // 쿠키를 먼저 읽어야 빌드 때 미리 그리지 않는다
  if (!deviceId) redirect("/enter");
  const c = await ready();
  if (!(await deviceValid(c, deviceId))) redirect("/enter");
  const me = await getIdentity(c, deviceId);
  if (!me) redirect("/setup");
  return { c, deviceId, me };
}

/** 이름 등록 전 단계(/setup)용: 기기만 확인 */
export async function needDevice(): Promise<{ c: Client; deviceId: string; me: Identity | null }> {
  const deviceId = await currentDevice();
  if (!deviceId) redirect("/enter");
  const c = await ready();
  if (!(await deviceValid(c, deviceId))) redirect("/enter");
  return { c, deviceId, me: await getIdentity(c, deviceId) };
}

export async function needAdmin(): Promise<Client> {
  if (!(await isAdmin())) redirect("/admin/login");
  return ready();
}
