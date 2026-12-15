import crypto from "node:crypto";
import type { Client } from "@libsql/client";
import { safeEqual } from "./crypto";
import { getSetting, setSetting } from "./settings";

const MAX_FAILS = 5;
const WINDOW_MS = 10 * 60_000;

export type EnterResult = { ok: true; deviceId: string } | { ok: false; reason: "wrong" | "locked" };

const IP_MAX_FAILS = 30; // 쿠키를 버려 가며 맞히는 것을 막는 느슨한 IP 상한 (기숙사 와이파이 공유 고려)

async function locked(c: Client, key: string, max: number, now: Date): Promise<boolean> {
  const f = await c.execute({ sql: "SELECT count, first_at FROM login_fails WHERE key = ?", args: [key] });
  const row = f.rows[0];
  return !!row && now.getTime() - new Date(String(row.first_at)).getTime() < WINDOW_MS && Number(row.count) >= max;
}

async function addFail(c: Client, key: string, now: Date): Promise<void> {
  const f = await c.execute({ sql: "SELECT first_at FROM login_fails WHERE key = ?", args: [key] });
  const fresh = f.rows[0] && now.getTime() - new Date(String(f.rows[0].first_at)).getTime() < WINDOW_MS;
  await c.execute(
    fresh
      ? { sql: "UPDATE login_fails SET count = count + 1 WHERE key = ?", args: [key] }
      : {
          sql: "INSERT INTO login_fails (key, count, first_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, first_at = excluded.first_at",
          args: [key, now.toISOString()],
        },
  );
}

/** limitKey = 기기 사전 쿠키 + IP(5번), ip = IP만(30번). 같은 와이파이의 다른 학생은 쉽게 잠기지 않는다. */
export async function enterCode(
  c: Client, code: string, limitKey: string, now: Date, existingDeviceId?: string, ip?: string,
): Promise<EnterResult> {
  const ipKey = ip ? `ip:${ip}` : null;
  if ((await locked(c, limitKey, MAX_FAILS, now)) || (ipKey && (await locked(c, ipKey, IP_MAX_FAILS, now)))) {
    return { ok: false, reason: "locked" };
  }
  const real = await getSetting(c, "entry_code");
  if (!real || !safeEqual(code, real)) {
    await addFail(c, limitKey, now);
    if (ipKey) await addFail(c, ipKey, now);
    return { ok: false, reason: "wrong" };
  }
  await c.execute({ sql: "DELETE FROM login_fails WHERE key = ?", args: [limitKey] });
  const version = await getSetting(c, "code_version");
  // 코드가 바뀐 뒤 다시 들어온 기기는 ID를 유지해 이름 묶음을 지킨다
  if (existingDeviceId) {
    const u = await c.execute({ sql: "UPDATE devices SET code_version = ?, last_seen_at = ? WHERE id = ?", args: [version, now.toISOString(), existingDeviceId] });
    if (u.rowsAffected) return { ok: true, deviceId: existingDeviceId };
  }
  const deviceId = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO devices (id, code_version, created_at, last_seen_at) VALUES (?, ?, ?, ?)",
    args: [deviceId, version, now.toISOString(), now.toISOString()],
  });
  return { ok: true, deviceId };
}

export async function deviceValid(c: Client, deviceId: string): Promise<boolean> {
  const r = await c.execute({ sql: "SELECT code_version FROM devices WHERE id = ?", args: [deviceId] });
  return r.rows.length > 0 && Number(r.rows[0].code_version) === (await getSetting(c, "code_version"));
}

/** 코드를 바꾸면 모든 기기가 다시 코드를 넣어야 한다(enterCode에 기존 기기 ID를 넘기면 유지). */
export async function changeEntryCode(c: Client, code: string): Promise<void> {
  await setSetting(c, "entry_code", code);
  await setSetting(c, "code_version", (await getSetting(c, "code_version")) + 1);
}

/** 사감 비밀번호: IP마다 10분에 10번까지 */
export const adminLocked = (c: Client, ip: string, now: Date) => locked(c, `admin:${ip}`, 10, now);
export const adminFailed = (c: Client, ip: string, now: Date) => addFail(c, `admin:${ip}`, now);
