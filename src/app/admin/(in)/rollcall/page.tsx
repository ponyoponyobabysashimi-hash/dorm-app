import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { PageHead, Section } from "@/components/Page";
import { ROLLCALL_TIME } from "@/config";
import { localDateTime } from "@/lib/format";
import { needAdmin } from "@/lib/guard";
import { rollCall } from "@/lib/rollcall";
import { kstParts } from "@/lib/time";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export default async function RollCallPage({ searchParams }: { searchParams: Promise<{ d?: string; t?: string }> }) {
  const { d, t } = await searchParams;
  const c = await needAdmin();
  const date = d && DATE.test(d) ? d : kstParts(new Date()).ymd;
  const time = t && TIME.test(t) ? t : ROLLCALL_TIME;
  const at = `${date}T${time}`;
  const r = await rollCall(c, at);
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
        {localDateTime(at)} 기준 · 점호 대상 {r.presentCount}명 · 외출·외박으로 빠진 학생 {r.awayCount}명. 앱에 호실·이름을 등록한 학생만 나와요. 인쇄(Ctrl+P)하면 명단만 깔끔하게 나와요.
      </Text>

      <Section title={`점호 대상 ${r.presentCount}명`}>
        {r.rooms.length === 0 ? <EmptyState isCompact title="등록된 학생이 없어요" /> : (
          <div className="roll">
            {r.rooms.map((x) => (
              <div key={x.room} className={`roll-room${x.present.length ? "" : " empty"}`}>
                <b>{x.room}호</b>
                <ul>{x.present.map((n) => <li key={n}>{n}</li>)}{x.present.length === 0 && <li style={{ listStyle: "none" }}>(모두 외출·외박)</li>}</ul>
              </div>
            ))}
          </div>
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
