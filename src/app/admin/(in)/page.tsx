import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { logout, rejectOut, rejectRes } from "@/app/admin/actions";
import { AdminPush } from "@/components/AdminPush";
import { PageHead, Section } from "@/components/Page";
import { RejectForm } from "@/components/RejectForm";
import { flagged } from "@/lib/board";
import { adminThreads } from "@/lib/complaints";
import { localDateTime } from "@/lib/format";
import { needAdmin } from "@/lib/guard";
import { OverdueList } from "@/components/OverdueList";
import { adminOutings, overdueOutings } from "@/lib/outings";
import { roomBoard } from "@/lib/reservations";
import { ROOMS, seatName, type RoomId } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { addDays, kstLocal, kstParts, opDay } from "@/lib/time";

function Stat({ href, n, label }: { href: string; n: number; label: string }) {
  return (
    <ClickableCard href={href} label={`${label} ${n}`}>
      <div className={`stat${n > 0 ? " hot" : ""}`}><b>{n}</b><span>{label}</span></div>
    </ClickableCard>
  );
}

export default async function AdminHome() {
  const c = await needAdmin();
  const now = new Date();
  const today = kstParts(now).ymd;
  const day = opDay(now);
  const rooms = Object.keys(ROOMS) as RoomId[];
  const [outs, boards, flags, threads, slots, overdue] = await Promise.all([
    adminOutings(c, today, addDays(today, 6), now),
    Promise.all(rooms.map((r) => roomBoard(c, r, day))),
    flagged(c),
    adminThreads(c),
    getSetting(c, "slots"),
    overdueOutings(c, kstLocal(now)),
  ]);
  const unread = threads.reduce((n, t) => n + t.unread, 0);
  const slotText = (room: RoomId, id: string) => {
    const s = slots[room].find((x) => x.id === id);
    return s ? `${s.start}~${s.end}` : "바뀐 시간대";
  };

  return (
    <main className="page wide">
      <PageHead title="오늘 한눈에" right={<form action={logout}><Button type="submit" variant="ghost" label="나가기" /></form>} />
      <div className="stats">
        <Stat href="/admin/board" n={flags.length} label="확인할 글" />
        <Stat href="/admin/complaints" n={unread} label="새 민원" />
        <Stat href="#outings" n={outs.filter((o) => o.status === "accepted").length} label="외출·외박" />
      </div>
      {overdue.length > 0 && (
        <Section title={`복귀 시간이 지난 학생 ${overdue.length}명`}>
          <OverdueList list={overdue} back="/admin" />
        </Section>
      )}
      <div><AdminPush vapidKey={process.env.VAPID_PUBLIC_KEY || ""} /></div>

      <div className="cols">
        <div id="outings">
          <Section title="외출·외박 (오늘부터 7일)">
            <Card padding={1}>
              {outs.length === 0 ? <EmptyState isCompact title="신청이 없어요" /> : (
                <List hasDividers>
                  {outs.map((o) => (
                    <ListItem
                      key={o.id} align="start"
                      label={`${o.roomNo}호 ${o.name}, ${o.kind} ${o.reason}`}
                      description={<>{localDateTime(o.leaveAt)} ~ {localDateTime(o.returnAt)}, 이번 주 {o.weekCount}번째{o.status === "rejected" && <><br />거절함: {o.rejectReason}</>}</>}
                      endContent={o.status === "rejected" ? <Badge label="거절됨" variant="error" /> : <RejectForm action={rejectOut} id={o.id} />}
                    />
                  ))}
                </List>
              )}
            </Card>
          </Section>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {rooms.map((r, i) => (
            <Section key={r} title={`${ROOMS[r].label} 오늘 예약 ${boards[i].length}건`}>
              <Card padding={1}>
                {boards[i].length === 0 ? <EmptyState isCompact title="예약이 없어요" /> : (
                  <List hasDividers>
                    {boards[i].map((b) => (
                      <ListItem
                        key={b.id} align="start"
                        label={`${b.roomNo}호 ${b.name}${b.seat ? ` ${seatName(r, b.seat)}` : ""}`}
                        description={slotText(r, b.slotId)}
                        endContent={<RejectForm action={rejectRes} id={b.id} />}
                      />
                    ))}
                  </List>
                )}
              </Card>
            </Section>
          ))}
        </div>
      </div>
    </main>
  );
}
