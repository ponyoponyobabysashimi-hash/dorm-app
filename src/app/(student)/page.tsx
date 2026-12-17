import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Armchair, DoorOpen, Pin } from "lucide-react";
import { Note, PageHead, Section } from "@/components/Page";
import { PointsCard } from "@/components/PointsCard";
import { listNotices } from "@/lib/board";
import { ago, localDateTime } from "@/lib/format";
import { needStudent } from "@/lib/guard";
import { myOutings } from "@/lib/outings";
import { myReservations } from "@/lib/reservations";
import { ROOMS, seatName } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { kstLocal, opDay } from "@/lib/time";

const MSG: Record<string, { ok: boolean; text: string }> = {
  requested: { ok: true, text: "사감선생님께 요청했어요. 열어 주시면 알림이 가요." },
  already_pending: { ok: false, text: "이미 요청했어요. 사감선생님이 확인할 때까지 기다려 주세요." },
};

export default async function Home({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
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
  const state = (rejected: boolean, ok: string) => <Badge label={rejected ? "거절됨" : ok} variant={rejected ? "error" : "success"} />;

  return (
    <main className="page">
      <PageHead title="공지" right={<span className="me">{me.room}호 {me.name}</span>} />

      <Note msg={m ? MSG[m] : undefined} />
      <PointsCard c={c} deviceId={deviceId} room={me.room} name={me.name} now={now} />

      {(mine.length > 0 || liveOuts.length > 0) && (
        <Section title="다가오는 내 신청">
          <Card padding={1}>
            <List hasDividers>
              {mine.map((r) => (
                <ListItem
                  key={r.id} href={`/rooms/${r.room}`}
                  startContent={<span className={`lamp-tile${r.status === "rejected" ? " off" : ""}`}><Armchair size={20} aria-hidden /></span>}
                  label={`${ROOMS[r.room].label}${r.seat ? ` ${seatName(r.room, r.seat)}` : ""}`}
                  description={r.rejectReason ? `거절 이유: ${r.rejectReason}` : `오늘 ${slotText(r.room, r.slotId)}`}
                  endContent={state(r.status === "rejected", "예약됨")}
                />
              ))}
              {liveOuts.map((o) => (
                <ListItem
                  key={o.id} href="/out"
                  startContent={<span className={`lamp-tile${o.status === "rejected" ? " off" : ""}`}><DoorOpen size={20} aria-hidden /></span>}
                  label={`${o.kind} ${o.reason}`}
                  description={`${localDateTime(o.leaveAt)} ~ ${localDateTime(o.returnAt)}`}
                  endContent={state(o.status === "rejected", "접수됨")}
                />
              ))}
            </List>
          </Card>
        </Section>
      )}

      <Section title="사감선생님 공지">
      {notices.length === 0 ? (
        <Card><EmptyState title="아직 올라온 공지가 없어요" description="새 공지가 올라오면 알림으로 알려 드려요." /></Card>
      ) : (
        notices.map((n) => (
          <ClickableCard key={n.id} href={`/n/${n.id}`} label={n.title}>
            <div className="row" style={{ marginBottom: 6 }}>
              {n.pinned && <Badge label="고정" variant="warning" icon={<Pin size="1em" aria-hidden />} />}
              <Heading level={3}>{n.title}</Heading>
            </div>
            <Text display="block" color="secondary" maxLines={3}>{n.body}</Text>
            <div className="row" style={{ marginTop: 10 }}>
              <Text type="supporting" color="secondary">
                {ago(n.createdAt, now)}{n.photos.length > 0 ? `, 사진 ${n.photos.length}` : ""}, 좋아요 {n.likeCount}, 댓글 {n.commentCount}
              </Text>
            </div>
          </ClickableCard>
        ))
      )}
      </Section>
    </main>
  );
}
