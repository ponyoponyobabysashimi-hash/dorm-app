import type { Client } from "@libsql/client";
import { DEFAULT_GYM_CAPACITY, DEFAULT_REPORT_THRESHOLD, DEFAULT_SLOTS } from "@/config";
import { CLOSE_MIN, OPEN_MIN } from "./time";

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

// 처음 값은 src/config.ts. 운영 중에는 사감선생님이 앱에서 고친다.
const defaultSlots = (): Slot[] => DEFAULT_SLOTS.map((s) => ({ ...s }));

const DEFAULTS: { [K in SettingKey]: () => Settings[K] } = {
  entry_code: () => process.env.ENTRY_CODE || "", // 비어 있으면 아무도 못 들어온다(저장소에 고정 코드 없음)
  code_version: () => 1,
  report_threshold: () => DEFAULT_REPORT_THRESHOLD,
  slots: () => ({ info: defaultSlots(), seminar: defaultSlots(), gym: defaultSlots() }),
  gym_capacity: () => DEFAULT_GYM_CAPACITY,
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

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** 운영일 기준 분(여는 시각 이전은 다음 날로 본다). reservations.slotMinutes와 같은 규칙 */
const opMin = (hm: string) => {
  const m = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  return m < OPEN_MIN ? m + 1440 : m;
};

/** 사감이 고친 시간대 목록 확인: 빈 줄은 버리고, 틀리거나 겹치는 같은 줄이 있으면 null. 시작 순 정렬.
 *  id는 시각에서 만든다: 시각을 그대로 두면 id도 같아서 오늘 이미 받은 예약이 그 시간대에 그대로 붙어 있다. */
export function cleanSlots(rows: { start: string; end: string }[]): Slot[] | null {
  const kept = rows.filter((r) => r.start || r.end);
  if (kept.some((r) => !HM.test(r.start) || !HM.test(r.end) || opMin(r.start) >= opMin(r.end) || opMin(r.end) > 1440 + CLOSE_MIN)) return null;
  const sorted = kept.sort((a, b) => opMin(a.start) - opMin(b.start));
  // 한 방 안에서 시간대가 겹치면 학생이 헷갈린다: 거부
  if (sorted.some((r, i) => i > 0 && opMin(r.start) < opMin(sorted[i - 1].end))) return null;
  return sorted.map((r) => ({ id: `t${opMin(r.start)}-${opMin(r.end)}`, start: r.start, end: r.end }));
}
