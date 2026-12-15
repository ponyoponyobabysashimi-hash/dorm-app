import { createClient, type Client } from "@libsql/client";

const g = globalThis as unknown as { __db?: Client; __dbReady?: Promise<void> };

export function db(): Client {
  if (!g.__db) g.__db = createClient({ url: process.env.DATABASE_URL || "file:data/dorm.db" });
  return g.__db;
}

// 표는 뒤의 작업들이 여기에 추가한다.
export const SCHEMA: string[] = [];

export async function applySchema(c: Client): Promise<void> {
  if (SCHEMA.length) await c.batch(SCHEMA, "write");
}

export async function ready(): Promise<Client> {
  if (!g.__dbReady) {
    g.__dbReady = applySchema(db()).catch((e) => {
      g.__dbReady = undefined;
      throw e;
    });
  }
  await g.__dbReady;
  return db();
}
