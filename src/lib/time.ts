// 서버는 UTC라서 모든 날짜 계산을 한국 시간으로 고정한다.
const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** 한국 시간의 날짜(YYYY-MM-DD)와 자정부터 지난 분(0~1439) */
export function kstParts(d: Date): { ymd: string; minutes: number } {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

import { HOURS } from "@/config";

const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
export const OPEN_MIN = hm(HOURS.open); // 예약 열림
export const CLOSE_MIN = hm(HOURS.close); // 다음 날 이용 끝

export function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 운영일: 여는 시각 ~ 다음 날 끝나는 시각. 여는 시각 전은 전날 운영일 */
export function opDay(now: Date): string {
  const { ymd, minutes } = kstParts(now);
  return minutes < OPEN_MIN ? addDays(ymd, -1) : ymd;
}

export function bookingOpen(now: Date): boolean {
  const { minutes } = kstParts(now);
  return minutes >= OPEN_MIN || minutes < CLOSE_MIN;
}

/** 그 주 월요일 (한국 날짜) */
export function weekStart(now: Date): string {
  const { ymd } = kstParts(now);
  const dow = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0=일
  return addDays(ymd, -((dow + 6) % 7));
}

/** 한국 시간 "YYYY-MM-DDTHH:mm" (datetime-local 값과 같은 꼴) */
export function kstLocal(d: Date): string {
  const { ymd, minutes } = kstParts(d);
  return `${ymd}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
