import Link from "next/link";
import { Icon } from "@/components/Icon";
import { listNotices } from "@/lib/board";
import { ago, localDateTime } from "@/lib/format";
import { needStudent } from "@/lib/guard";
import { myOutings } from "@/lib/outings";
import { myReservations } from "@/lib/reservations";
import { ROOMS, seatName } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { kstLocal, opDay } from "@/lib/time";

export default async function Home() {
  const { c, deviceId, me } = await needStudent();
  const now = new Date();
  const [notices, res, outs, slots] = await Promise.all([
    listNotices(c, deviceId),
    myReservations(c, deviceId, opDay(now)),
    myOutings(c, deviceId),
    getSetting(c, "slots"),
  ]);
  const nowLocal = kstLocal(now);
  const liveOuts = outs.filter((o) => o.status !== "cancelled" && o.returnAt >= nowLocal).slice(0, 3);
  const mine = res.filter((r) => r.status !== "cancelled");
  const slotText = (room: keyof typeof slots, id: string) => {
    const s = slots[room].find((x) => x.id === id);
    return s ? `${s.start}~${s.end}` : "";
  };

  return (
    <main>
      <header className="top">
        <h1>공지</h1>
        <span className="me">{me.room}호 {me.name}</span>
      </header>

      {(mine.length > 0 || liveOuts.length > 0) && (
        <>
          <div className="section-title">다가오는 내 신청</div>
          <div className="passes">
            {mine.map((r) => (
              <Link key={r.id} href={`/rooms/${r.room}`} className={`pass${r.status === "rejected" ? " rejected" : ""}`}>
                <span className="tile"><Icon name="seat" size={20} /></span>
                <span className="what">{ROOMS[r.room].label}{r.seat ? ` ${seatName(r.room, r.seat)}` : ""}</span>
                <span className="when">{r.rejectReason ? `거절 이유: ${r.rejectReason}` : `오늘 ${slotText(r.room, r.slotId)}`}</span>
                <span className="state">{r.status === "rejected" ? "거절됨" : "예약됨"}</span>
              </Link>
            ))}
            {liveOuts.map((o) => (
              <Link key={o.id} href="/out" className={`pass${o.status === "rejected" ? " rejected" : ""}`}>
                <span className="tile"><Icon name="door" size={20} /></span>
                <span className="what">{o.kind} {o.reason}</span>
                <span className="when">{localDateTime(o.leaveAt)} ~ {localDateTime(o.returnAt)}</span>
                <span className="state">{o.status === "rejected" ? "거절됨" : "접수됨"}</span>
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="section-title">사감선생님 공지</div>
      {notices.length === 0 ? (
        <p className="empty">아직 올라온 공지가 없어요.</p>
      ) : (
        notices.map((n) => (
          <Link key={n.id} href={`/n/${n.id}`} className="card" style={{ display: "block" }}>
            <h2>{n.pinned && <span className="chip" style={{ marginRight: 8, verticalAlign: 2 }}><Icon name="pin" size={12} />고정</span>}{n.title}</h2>
            <p className="body" style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.body}</p>
            <div className="meta">
              <span>{ago(n.createdAt, now)}</span>
              {n.photos.length > 0 && <span>사진 {n.photos.length}</span>}
              <span>좋아요 {n.likeCount}</span>
              <span>댓글 {n.commentCount}</span>
            </div>
          </Link>
        ))
      )}
      <div style={{ height: 16 }} />
    </main>
  );
}
