"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { cancelSeat, reserveSeat } from "@/app/(student)/actions";
import type { BoardItem, MyReservation } from "@/lib/reservations";
import { seatName, type RoomId, type Seat } from "@/lib/rooms";
import type { Slot } from "@/lib/settings";

const ROOM_TABS: { id: RoomId; label: string }[] = [
  { id: "info", label: "정보검색실" },
  { id: "seminar", label: "세미나실" },
  { id: "gym", label: "체력단련실" },
];

const WHY: Record<string, string> = {
  closed: "지금은 예약할 수 없는 시간이에요. 06:50부터 그날 예약이 열려요.",
  no_identity: "호실과 이름을 먼저 정해 주세요.",
  bad_seat: "없는 자리예요. 새로고침해 주세요.",
  bad_slot: "시간대가 바뀌었어요. 새로고침해 주세요.",
  taken: "방금 다른 학생이 예약했어요. 다른 자리를 골라 주세요.",
  overlap: "이 시간에 이미 다른 예약이 있어요. 한 시간대에는 한 곳만 예약할 수 있어요.",
  full: "이 시간대는 정원이 다 찼어요.",
};

type Props = {
  room: RoomId; label: string; seats: Seat[] | null; rules: string[];
  slots: (Slot & { past: boolean })[]; slotId: string; open: boolean;
  taken: BoardItem[]; mine: MyReservation[]; allSlots: Slot[];
};

export function RoomView(p: Props) {
  const router = useRouter();
  const [pick, setPick] = useState<string | null | undefined>(undefined); // undefined = 시트 닫힘, null = 체단실
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();

  // 다른 학생의 예약이 보이도록 5초마다 새로 받는다
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router]);

  const slot = p.slots.find((s) => s.id === p.slotId);
  const takenBy = new Map(p.taken.map((t) => [t.seat ?? "", t]));
  const myHere = p.taken.find((t) => t.mine);
  const slotText = (id: string) => {
    const s = p.allSlots.find((x) => x.id === id);
    return s ? `${s.start}~${s.end}` : "";
  };
  const seatLabel = (id: string | null) => seatName(p.room, id);

  function confirm() {
    const seat = pick ?? null;
    start(async () => {
      const r = await reserveSeat(p.room, seat, p.slotId);
      setPick(undefined);
      setMsg(r.ok ? { ok: true, text: "예약했어요." } : { ok: false, text: WHY[r.reason] ?? "예약하지 못했어요." });
      router.refresh();
    });
  }

  function cancel(id: string) {
    start(async () => {
      await cancelSeat(id);
      setMsg({ ok: true, text: "예약을 취소했어요." });
      router.refresh();
    });
  }

  return (
    <main>
      <header className="top"><h1>특별실 예약</h1></header>
      <nav className="seg rooms-seg" aria-label="특별실">
        {ROOM_TABS.map((t) => (
          <Link key={t.id} href={`/rooms/${t.id}`} aria-current={t.id === p.room ? "page" : undefined}>{t.label}</Link>
        ))}
      </nav>

      {p.slots.length === 0 ? (
        <p className="empty" style={{ marginTop: 12 }}>아직 정해진 시간대가 없어요.</p>
      ) : (
        <nav className="slots" aria-label="시간대">
          {p.slots.map((s) => (
            <Link key={s.id} href={`/rooms/${p.room}?s=${s.id}`} replace scroll={false} aria-current={s.id === p.slotId ? "true" : undefined} className={s.past ? "past" : undefined}>
              {s.start}~{s.end}
            </Link>
          ))}
        </nav>
      )}

      {msg && <p className={`notice${msg.ok ? "" : " error"}`} role="status">{msg.text}</p>}
      {!p.open && <p className="notice">지금은 예약 시간이 아니에요. 매일 06:50에 그날 예약이 열려요.</p>}

      {slot && p.seats && (
        <div className="map-wrap">
          <div className={`map ${p.room}`} role="group" aria-label={`${p.label} 자리 배치도, ${slot.start}~${slot.end}`}>
            {p.seats.map((s) => {
              const t = takenBy.get(s.id);
              const cls = t ? (t.mine ? "seat mine" : "seat taken") : pick === s.id ? "seat sel" : "seat";
              return (
                <button
                  key={s.id}
                  className={cls}
                  style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
                  disabled={!!t || slot.past || !p.open}
                  aria-label={`${s.group ? s.group + " " : ""}${s.label}번 ${t ? (t.mine ? "내 자리" : "예약됨") : "빈자리"}`}
                  onClick={() => { setMsg(null); setPick(s.id); }}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
          <div className="legend"><span><i />빈자리</span><span><i className="t" />예약됨</span><span><i className="m" />내 자리</span></div>
        </div>
      )}

      {slot && !p.seats && (
        <>
          <div className="section-title">{slot.start}~{slot.end} 신청 {p.taken.length}명</div>
          {p.taken.length ? (
            <div className="list">
              {p.taken.map((t) => (
                <div key={t.id}><span>{t.roomNo}호 {t.name}</span>{t.mine && <span className="chip">나</span>}</div>
              ))}
            </div>
          ) : (
            <p className="empty">아직 신청한 학생이 없어요.</p>
          )}
          {!myHere && (
            <div className="form-actions">
              <button className="btn block" disabled={busy || slot.past || !p.open} onClick={() => { setMsg(null); setPick(null); }}>이 시간 신청하기</button>
            </div>
          )}
        </>
      )}

      {p.rules.length > 0 && (
        <ul className="rules">{p.rules.map((r) => <li key={r}>{r}</li>)}</ul>
      )}

      {p.mine.length > 0 && (
        <>
          <div className="section-title">오늘 내 {p.label} 예약</div>
          <div className="list">
            {p.mine.map((m) => (
              <div key={m.id}>
                <div>
                  <div>{slotText(m.slotId)}{m.seat ? ` · ${seatLabel(m.seat)}` : ""}</div>
                  {m.status === "rejected" && <div className="reason">거절 이유: {m.rejectReason}</div>}
                </div>
                {m.status === "rejected" ? (
                  <span className="chip red">거절됨</span>
                ) : (
                  <button className="btn small ghost" disabled={busy} onClick={() => cancel(m.id)}>취소</button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ height: 16 }} />

      {pick !== undefined && slot && (
        <>
          <div className="sheet-bg" onClick={() => setPick(undefined)} />
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
            <h3 id="sheet-title">{p.label}{pick ? ` ${seatLabel(pick)}` : ""} 예약할까요?</h3>
            <p>오늘 {slot.start}~{slot.end}</p>
            <div className="btns">
              <button className="btn ghost" onClick={() => setPick(undefined)}>닫기</button>
              <button className="btn" disabled={busy} onClick={confirm} autoFocus>{busy ? "예약하는 중…" : "예약하기"}</button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
