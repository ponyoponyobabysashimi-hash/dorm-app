import { createClient, type Client } from "@libsql/client";
import { applySchema } from "./db";

/** 시험 전용: 메모리 DB에 스키마 적용 */
export async function testDb(): Promise<Client> {
  const c = createClient({ url: ":memory:" });
  await applySchema(c);
  await c.execute("INSERT INTO settings (key, value) VALUES ('entry_code', '\"000000\"')"); // 시험용 입장 코드
  return c;
}

let seq = 0;
/** 시험 전용: 입장 + (선택) 호실·이름 묶은 기기 ID */
export async function testStudent(c: Client, room?: string, name?: string): Promise<string> {
  const { enterCode } = await import("./access");
  const { bindIdentity } = await import("./identity");
  const r = await enterCode(c, "000000", `t${seq++}`, new Date());
  if (!r.ok) throw new Error("enter failed");
  if (room && name && (await bindIdentity(c, r.deviceId, room, name)) !== "ok") throw new Error("bind failed");
  return r.deviceId;
}
