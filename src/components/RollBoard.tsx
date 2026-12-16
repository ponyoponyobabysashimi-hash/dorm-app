"use client";

import { useState } from "react";
import { markRoll } from "@/app/admin/actions";

type Mark = "present" | "absent";
type Room = { room: string; names: string[] };

const NEXT: Record<string, Mark | null> = { none: "present", present: "absent", absent: null };
const ICON: Record<string, string> = { none: "", present: "출석", absent: "결석" };

/** 이름을 누를 때마다 미확인 → 출석 → 결석 → 미확인. 누르는 즉시 저장한다 */
export function RollBoard({ date, rooms, initial }: { date: string; rooms: Room[]; initial: Record<string, Mark> }) {
  const [marks, setMarks] = useState(initial);
  const [err, setErr] = useState(false);
  const all = rooms.flatMap((r) => r.names.map((n) => `${r.room}|${n}`));
  const count = (s: Mark) => all.filter((k) => marks[k] === s).length;

  async function tap(room: string, name: string) {
    const key = `${room}|${name}`;
    const before = marks[key];
    const next = NEXT[before ?? "none"];
    setMarks((m) => {
      const c = { ...m };
      if (next) c[key] = next; else delete c[key];
      return c;
    });
    setErr(false);
    const ok = await markRoll(date, room, name, next).catch(() => false);
    if (!ok) {
      setErr(true);
      setMarks((m) => {
        const c = { ...m };
        if (before) c[key] = before; else delete c[key];
        return c;
      });
    }
  }

  return (
    <>
      <p className="roll-sum" aria-live="polite">
        출석 <b>{count("present")}</b> · 결석 <b className={count("absent") ? "bad" : ""}>{count("absent")}</b> · 아직 <b>{all.length - count("present") - count("absent")}</b>
        {err && <span className="bad"> · 저장하지 못했어요. 다시 눌러 주세요.</span>}
      </p>
      <div className="roll">
        {rooms.map((r) => (
          <div key={r.room} className={`roll-room${r.names.length ? "" : " empty"}`}>
            <b>{r.room}호</b>
            {r.names.length === 0 && <span>(모두 외출·외박)</span>}
            {r.names.map((n) => {
              const s = marks[`${r.room}|${n}`] ?? "none";
              return (
                <button key={n} type="button" className="roll-name" data-s={s} onClick={() => tap(r.room, n)} aria-label={`${r.room}호 ${n} ${ICON[s] || "미확인"}`}>
                  <i aria-hidden />{n}<small>{ICON[s]}</small>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
