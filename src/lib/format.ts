import { kstParts } from "./time";

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** 피드용 상대 시간 (한국 날짜 기준) */
export function ago(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const min = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (min < 1) return "방금";
  if (min < 60) return `${min}분 전`;
  const a = kstParts(d).ymd;
  const b = kstParts(now).ymd;
  if (a === b) return `${Math.floor(min / 60)}시간 전`;
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (a === kstParts(yesterday).ymd) return "어제";
  return `${a.slice(5, 7)}.${a.slice(8, 10)}`;
}

/** "YYYY-MM-DDTHH:mm"(한국 시간) → "12.19 (금) 17:00" */
export function localDateTime(v: string): string {
  const dow = DOW[new Date(`${v.slice(0, 10)}T00:00:00Z`).getUTCDay()];
  return `${v.slice(5, 7)}.${v.slice(8, 10)} (${dow}) ${v.slice(11, 16)}`;
}
