import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { markAllAction } from "@/app/admin/actions";
import { OverdueList } from "@/components/OverdueList";
import { PageHead, Section } from "@/components/Page";
import { RollBoard } from "@/components/RollBoard";
import { Submit } from "@/components/ui";
import { overdueOutings } from "@/lib/outings";
import { ROLLCALL_TIME } from "@/config";
import { localDateTime } from "@/lib/format";
import { needAdmin } from "@/lib/guard";
import { marksFor, rollCall } from "@/lib/rollcall";
import { kstLocal, kstParts } from "@/lib/time";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default async function RollCallPage({ searchParams }: { searchParams: Promise<{ d?: string; t?: string }> }) {
  const { d, t } = await searchParams;
  const c = await needAdmin();
  const date = d && DATE.test(d) ? d : kstParts(new Date()).ymd;
  const time = t && TIME.test(t) ? t : ROLLCALL_TIME;
  const at = `${date}T${time}`;
  const [r, marks, overdue] = await Promise.all([rollCall(c, at), marksFor(c, date), overdueOutings(c, kstLocal(new Date()))]);
  const back = `/admin/rollcall?d=${date}&t=${time}`;
  const away = r.rooms.flatMap((x) => x.away.map((a) => ({ ...a, room: x.room })));

  return (
    <main className="page wide">
      <PageHead title="점호 명렬표" />
      <Card>
        <form method="get" className="row no-print">
          <label className="row">날짜 <input type="date" name="d" defaultValue={date} /></label>
          <label className="row">시각 <input type="time" name="t" defaultValue={time} /></label>
          <button type="submit">다시 보기</button>
        </form>
      </Card>
      <Text type="supporting" color="secondary">
        {localDateTime(at)} 기준 · 점호 대상 {r.presentCount}명 · 외출·외박으로 빠진 학생 {r.awayCount}명. 설정에서 올린 학생 명단과 앱에 등록한 학생이 나와요. 이름을 누르면 출석 → 결석 → 지움 순으로 바뀌고 바로 저장돼요. 인쇄(Ctrl+P)하면 명단만 깔끔하게 나와요.
      </Text>

      {overdue.length > 0 && (
        <Section title={`복귀 시간이 지난 학생 ${overdue.length}명`}>
          <OverdueList list={overdue} back={back} />
        </Section>
      )}

      <Section
        title={`점호 대상 ${r.presentCount}명`}
        right={<form action={markAllAction} className="no-print"><input type="hidden" name="at" value={at} /><input type="hidden" name="back" value={back} /><Submit label="남은 사람 모두 출석" variant="secondary" size="sm" /></form>}
      >
        {r.rooms.length === 0 ? <EmptyState isCompact title="등록된 학생이 없어요" /> : (
          <RollBoard date={date} rooms={r.rooms.map((x) => ({ room: x.room, names: x.present }))} initial={marks} />
        )}
      </Section>

      <Section title={`빠진 학생 ${r.awayCount}명`}>
        <Card padding={1}>
          {away.length === 0 ? <EmptyState isCompact title="빠진 학생이 없어요" /> : (
            <VStack gap={0}>
              <List hasDividers>
                {away.map((a) => (
                  <ListItem
                    key={`${a.room}${a.name}`} label={`${a.room}호 ${a.name}`}
                    description={`${a.reason} · ${localDateTime(a.returnAt)}에 돌아옴`}
                    endContent={<Badge label={a.kind} />}
                  />
                ))}
              </List>
            </VStack>
          )}
        </Card>
      </Section>
    </main>
  );
}
