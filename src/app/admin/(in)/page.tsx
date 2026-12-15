import Link from "next/link";
import { logout, rejectOut, rejectRes } from "@/app/admin/actions";
import { AdminPush } from "@/components/AdminPush";
import { RejectForm } from "@/components/RejectForm";
import { flagged } from "@/lib/board";
import { adminThreads } from "@/lib/complaints";
import { localDateTime } from "@/lib/format";
import { needAdmin } from "@/lib/guard";
import { adminOutings } from "@/lib/outings";
import { roomBoard } from "@/lib/reservations";
import { ROOMS, seatName, type RoomId } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { addDays, kstParts, opDay } from "@/lib/time";

export default async function AdminHome() {
  const c = await needAdmin();
  const now = new Date();
  const today = kstParts(now).ymd;
  const day = opDay(now);
  const rooms = Object.keys(ROOMS) as RoomId[];
  const [outs, boards, flags, threads, slots] = await Promise.all([
    adminOutings(c, today, addDays(today, 6), now),
    Promise.all(rooms.map((r) => roomBoard(c, r, day))),
    flagged(c),
    adminThreads(c),
    getSetting(c, "slots"),
  ]);
  const waiting = flags.length;
  const unread = threads.reduce((n, t) => n + t.unread, 0);
  const slotText = (room: RoomId, id: string) => {
    const s = slots[room].find((x) => x.id === id);
    return s ? `${s.start}~${s.end}` : "바뀐 시간대";
  };

  return (
    <main>
      <header className="top">
        <h1>오늘 한눈에</h1>
        <form action={logout}><button className="link-btn">나가기</button></form>
      </header>
      <div className="stats">
        <Link href="/admin/board"><b>{waiting}</b><span>확인할 글</span></Link>
        <Link href="/admin/complaints"><b>{unread}</b><span>새 민원</span></Link>
        <a href="#outings"><b>{outs.filter((o) => o.status === "accepted").length}</b><span>외출·외박</span></a>
      </div>
      <AdminPush vapidKey={process.env.VAPID_PUBLIC_KEY || ""} />

      <div className="cols">
      <section>
      <div className="section-title" id="outings">외출·외박 (오늘부터 7일)</div>
      {outs.length === 0 ? (
        <p className="empty">신청이 없어요.</p>
      ) : (
        <div className="list">
          {outs.map((o) => (
            <div key={o.id} className="wrap">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div><b>{o.roomNo}호 {o.name}</b> · {o.kind} · {o.reason}</div>
                <div className="sub">{localDateTime(o.leaveAt)} → {localDateTime(o.returnAt)} · 이번 주 {o.weekCount}번째</div>
                {o.status === "rejected" && <div className="reason">거절함: {o.rejectReason}</div>}
              </div>
              {o.status === "rejected" ? <span className="chip red">거절됨</span> : <RejectForm action={rejectOut} id={o.id} />}
            </div>
          ))}
        </div>
      )}

      </section>
      <section>
      {rooms.map((r, i) => (
        <section key={r}>
          <div className="section-title">{ROOMS[r].label} 오늘 예약 {boards[i].length}건</div>
          {boards[i].length === 0 ? (
            <p className="empty">예약이 없어요.</p>
          ) : (
            <div className="list">
              {boards[i].map((b) => (
                <div key={b.id} className="wrap">
                  <div style={{ flex: 1 }}>
                    <div><b>{b.roomNo}호 {b.name}</b>{b.seat ? ` · ${seatName(r, b.seat)}` : ""}</div>
                    <div className="sub">{slotText(r, b.slotId)}</div>
                  </div>
                  <RejectForm action={rejectRes} id={b.id} />
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
      </section>
      </div>
      <div style={{ height: 16 }} />
    </main>
  );
}
