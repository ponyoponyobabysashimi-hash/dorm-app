import { createClient, type Client } from "@libsql/client";
import { applySchema } from "./db";

/** 시험 전용: 메모리 DB에 스키마 적용 */
export async function testDb(): Promise<Client> {
  const c = createClient({ url: ":memory:" });
  await applySchema(c);
  return c;
}
