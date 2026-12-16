import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { withdrawOuting, applyOuting } from "@/app/(student)/actions";
import { Note, PageHead, Section } from "@/components/Page";
import { Choice, Field, Submit, When } from "@/components/ui";
import { localDateTime } from "@/lib/format";
import { needStudent } from "@/lib/guard";
import { myOutings } from "@/lib/outings";
import { kstLocal } from "@/lib/time";

const MSG: Record<string, { ok: boolean; text: string }> = {
  sent: { ok: true, text: "신청했어요. 사감선생님이 거절하지 않으면 그대로 접수돼요." },
  cancelled: { ok: true, text: "신청을 취소했어요." },
  cancel_failed: { ok: false, text: "취소하지 못했어요. 이미 거절됐거나 지난 신청이에요." },
  invalid: { ok: false, text: "사유와 시간을 확인해 주세요. 돌아오는 시간은 나가는 시간보다 늦어야 해요." },
  not_today: { ok: false, text: "외출·외박은 오늘 나가는 것만 신청할 수 있어요." },
  no_identity: { ok: false, text: "호실과 이름을 먼저 정해 주세요." },
};

export default async function OutPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { c, deviceId, me } = await needStudent();
  const list = (await myOutings(c, deviceId)).filter((o) => o.status !== "cancelled").slice(0, 20);
  const nowLocal = kstLocal(new Date());
  const today = nowLocal.slice(0, 10);

  return (
    <main className="page">
      <PageHead title="외출·외박 신청" right={<span className="me">{me.room}호 {me.name}</span>} />
      <Note msg={m ? MSG[m] : undefined} />

      <Card>
        <form action={applyOuting}>
          <VStack gap={4}>
            <Choice label="구분" name="kind" options={["외출", "외박"]} />
            <Field label="사유" name="reason" maxLength={200} required placeholder="예: 병원 진료" />
            <When label="나가는 시간 (오늘만)" name="leaveAt" min={today + "T00:00"} max={today + "T23:59"} />
            <When label="돌아오는 시간" name="returnAt" min={today + "T00:00"} />
            <Text type="supporting" color="secondary">사감선생님이 거절하지 않으면 그대로 접수돼요. 거절되면 알림이 가요.</Text>
            <Submit label="신청하기" size="lg" full />
          </VStack>
        </form>
      </Card>

      <Section title="내 신청">
        <Card padding={1}>
          {list.length === 0 ? (
            <EmptyState isCompact title="아직 신청한 적이 없어요" />
          ) : (
            <List hasDividers>
              {list.map((o) => (
                <ListItem
                  key={o.id}
                  label={`${o.kind} ${o.reason}`}
                  description={
                    <>
                      {localDateTime(o.leaveAt)} ~ {localDateTime(o.returnAt)}
                      {o.status === "rejected" && <><br />거절 이유: {o.rejectReason}</>}
                    </>
                  }
                  endContent={
                    o.status === "rejected" ? <Badge label="거절됨" variant="error" />
                    : o.returnAt > nowLocal ? (
                      <form action={withdrawOuting}>
                        <input type="hidden" name="id" value={o.id} />
                        <Submit label="취소" variant="secondary" size="sm" />
                      </form>
                    ) : <Badge label="지난 신청" />
                  }
                />
              ))}
            </List>
          )}
        </Card>
      </Section>
    </main>
  );
}
