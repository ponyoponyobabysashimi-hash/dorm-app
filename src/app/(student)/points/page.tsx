import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { PageHead, Section } from "@/components/Page";
import { POINT_STAGES } from "@/config";
import { kstLocal } from "@/lib/time";
import { localDateTime } from "@/lib/format";
import { needStudent } from "@/lib/guard";
import { summary } from "@/lib/points";

export default async function PointsPage() {
  const { c, me } = await needStudent();
  const s = await summary(c, me.room, me.name);
  const next = [...POINT_STAGES].sort((a, b) => a.at - b.at).find((x) => x.at > s.current);
  const worst = s.actions.find((a) => a.kind === "명령퇴사") ?? s.actions.find((a) => a.kind === "경고") ?? s.actions[0];

  return (
    <main className="page">
      <PageHead title="내 상벌점" right={<span className="me">{me.room}호 {me.name}</span>} />
      {worst && <Banner status="error" title={`${worst.kind}을(를) 받았어요`} description={worst.reason} />}
      <div className="stats">
        <div className="stat"><b>{s.merit}</b><span>상점</span></div>
        <div className={`stat${s.demerit > 0 ? " hot" : ""}`}><b>{s.demerit}</b><span>벌점</span></div>
        <div className={`stat${s.current > 0 ? " hot" : ""}`}><b>{s.current}</b><span>현재 벌점</span></div>
      </div>
      <Text type="supporting" color="secondary">
        현재 벌점 = 벌점 − 상점 (0 아래로는 내려가지 않아요).{" "}
        {next ? `${next.at}점이 되면 '${next.label}'이 돼요. 지금 ${next.at - s.current}점 남았어요.` : "가장 높은 단계예요."}
      </Text>
      {s.stage && <Badge label={s.stage} variant="error" />}

      <Section title="기록">
        <Card padding={1}>
          {s.entries.length === 0 ? <EmptyState isCompact title="아직 기록이 없어요" /> : (
            <List hasDividers>
              {s.entries.map((e) => (
                <ListItem
                  key={e.id}
                  label={`${e.kind}${e.amount ? ` ${e.amount}점` : ""}${e.voided ? " (취소됨)" : ""}`}
                  description={<>{e.reason}<br />{localDateTime(kstLocal(new Date(e.createdAt)))}</>}
                  endContent={e.voided ? <Badge label="취소" /> : <Badge label={e.kind} variant={e.kind === "상점" ? "success" : e.kind === "벌점" ? "warning" : "error"} />}
                />
              ))}
            </List>
          )}
        </Card>
      </Section>
    </main>
  );
}
