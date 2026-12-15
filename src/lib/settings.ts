import type { Client } from "@libsql/client";

export type Slot = { id: string; start: string; end: string };
export type Slots = { info: Slot[]; seminar: Slot[]; gym: Slot[] };

type Settings = {
  entry_code: string;
  code_version: number;
  report_threshold: number;
  slots: Slots;
  gym_capacity: number;
};
export type SettingKey = keyof Settings;

// 시간대 처음 값은 대표가 말한 "대충 이런 식" 값. 실제 값은 사감선생님이 앱에서 고친다.
const defaultSlots = (): Slot[] => [
  { id: "s1", start: "09:00", end: "10:00" },
  { id: "s2", start: "10:00", end: "11:30" },
  { id: "s3", start: "12:00", end: "13:00" },
];

const DEFAULTS: { [K in SettingKey]: () => Settings[K] } = {
  entry_code: () => process.env.ENTRY_CODE || "000000",
  code_version: () => 1,
  report_threshold: () => 5,
  slots: () => ({ info: defaultSlots(), seminar: defaultSlots(), gym: defaultSlots() }),
  gym_capacity: () => 0,
};

export async function getSetting<K extends SettingKey>(c: Client, key: K): Promise<Settings[K]> {
  const r = await c.execute({ sql: "SELECT value FROM settings WHERE key = ?", args: [key] });
  return r.rows.length ? (JSON.parse(String(r.rows[0].value)) as Settings[K]) : DEFAULTS[key]();
}

export async function setSetting<K extends SettingKey>(c: Client, key: K, value: Settings[K]): Promise<void> {
  await c.execute({
    sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [key, JSON.stringify(value)],
  });
}
