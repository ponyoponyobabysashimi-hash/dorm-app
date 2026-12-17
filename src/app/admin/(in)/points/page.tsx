import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { VStack } from "@astryxdesign/core/VStack";
import { decideViewAction, giveEntryAction, voidEntryAction } from "@/app/admin/actions";
import { Note, PageHead, Section } from "@/components/Page";
import { Area, Choice, Field, Num, Submit } from "@/components/ui";
import { localDateTime } from "@/lib/format";
import { needAdmin } from "@/lib/guard";
import { ledger, pendingRequests, summary } from "@/lib/points";
import { kstLocal } from "@/lib/time";
import { MAX_POINT } from "@/config";

const MSG: Record<string, { ok: boolean; text: string }> = {
  given: { ok: true, text: "기록했어요. 학생에게 알림이 가요." },
  voided: { ok: true, text: "기록을 취소했어요." },
  invalid: { ok: false, text: `구분·점수(1~${MAX_POINT})·사유를 확인해 주세요.` },
  view_shown: { ok: true, text: "열어 줬어요. 학생이 잠깐 볼 수 있어요." },
  view_declined: { ok: true, text: "거절했어요. 학생에게 알림이 가요." },
  view_gone: { ok: false, text: "이미 처리된 요청이에요." },
  unknown_student: { ok: false, text: "등록된 학생이 아니에요." },
};

export default async function AdminPoints({ searchParams }: { searchParams: Promise<{ q?: string; s?: string; m?: string }> }) {
  const { q = "", s, m } = await searchParams;
  const c = await needAdmin();
  const list = await ledger(c, q);
  const reqs = await pendingRequests(c);
  const [roomNo, name] = (s ?? "").split("|");
  const picked = roomNo && name ? list.find((x) => x.roomNo === roomNo && x.name === name) ?? (await ledger(c, name)).find((x) => x.roomNo === roomNo && x.name === name) : undefined;
  const detail = picked ? await summary(c, picked.roomNo, picked.name) : null;
  const back = `/admin/points?q=${encodeURIComponent(q)}`;

  return (
    <main className="page wide">
      <PageHead title="상벌점" />
      <Note msg={m ? MSG[m] : undefined} />
      {reqs.length > 0 && (
        <Section title={`열람 요청 ${reqs.length}건`}>
          <Card padding={1}>
            <List hasDividers>
              {reqs.map((r) => (
                <ListItem
                  key={r.id} label={`${r.roomNo}호 ${r.name}`}
                  description={`${localDateTime(kstLocal(new Date(r.createdAt)))}에 요청`}
                  endContent={(
                    <div style={{ display: "flex", gap: 8 }}>
                      {[["1", "보여주기", "primary"], ["0", "거절", "secondary"]].map(([v, l, k]) => (
                        <form key={v} action={decideViewAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="show" value={v} />
                          <Submit label={l} variant={k as "primary" | "secondary"} size="sm" />
                        </form>
                      ))}
                    </div>
                  )}
                />
              ))}
            </List>
          </Card>
        </Section>
      )}
      <div className="cols">
        <VStack gap={4}>
          <Card>
            <form method="get">
              <VStack gap={3}>
                <Field label="이름이나 호실로 찾기" name="q" type="search" value={q} placeholder="예: 김민준 또는 224" />
                <Submit label="찾기" variant="secondary" full />
              </VStack>
            </form>
          </Card>
          <Section title={`학생 ${list.length}명 (현재 벌점 높은 순)`}>
            <Card padding={1}>
              {list.length === 0 ? <EmptyState isCompact title="학생이 없어요" /> : (
                <List hasDividers>
                  {list.slice(0, 120).map((x) => (
                    <ListItem
                      key={x.deviceId} href={`${back}&s=${encodeURIComponent(`${x.roomNo}|${x.name}`)}`}
                      label={`${x.roomNo}호 ${x.name}`}
                      description={`상점 ${x.merit} · 벌점 ${x.demerit} · 현재 ${x.current}${x.lastAction ? ` · ${x.lastAction} 받음` : ""}`}
                      endContent={x.stage ? <Badge label={x.stage} variant="error" /> : undefined}
                    />
                  ))}
                </List>
              )}
            </Card>
          </Section>
        </VStack>

        <VStack gap={4}>
          {!picked || !detail ? <EmptyState isCompact title="왼쪽에서 학생을 골라 주세요" /> : (
            <>
              <Section title={`${picked.roomNo}호 ${picked.name}: 상점 ${detail.merit} · 벌점 ${detail.demerit} · 현재 ${detail.current}`}>
                <Card>
                  <form action={giveEntryAction}>
                    <input type="hidden" name="roomNo" value={picked.roomNo} />
                    <input type="hidden" name="name" value={picked.name} />
                    <VStack gap={3}>
                      <Heading level={3}>점수·조치 주기</Heading>
                      <Choice label="구분" name="kind" options={["상점", "벌점", "주의", "경고", "명령퇴사"]} value="벌점" />
                      <Num label={`점수 (상점·벌점만, 1~${MAX_POINT})`} name="amount" min={1} max={MAX_POINT} value={1} />
                      <Area label="사유 (학생에게 보여요)" name="reason" rows={2} maxLength={200} required />
                      <input type="hidden" name="back" value={`${back}&s=${encodeURIComponent(`${picked.roomNo}|${picked.name}`)}`} />
                      <Submit label="기록하기" full />
                    </VStack>
                  </form>
                </Card>
              </Section>
              <Section title="기록">
                <Card padding={1}>
                  {detail.entries.length === 0 ? <EmptyState isCompact title="기록이 없어요" /> : (
                    <List hasDividers>
                      {detail.entries.map((e) => (
                        <ListItem
                          key={e.id} align="start"
                          label={`${e.kind}${e.amount ? ` ${e.amount}점` : ""}${e.voided ? " (취소됨)" : ""}`}
                          description={<>{e.reason}<br />{localDateTime(kstLocal(new Date(e.createdAt)))}</>}
                          endContent={e.voided ? undefined : (
                            <form action={voidEntryAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <input type="hidden" name="back" value={`${back}&s=${encodeURIComponent(`${picked.roomNo}|${picked.name}`)}`} />
                              <Submit label="취소" variant="destructive" size="sm" />
                            </form>
                          )}
                        />
                      ))}
                    </List>
                  )}
                </Card>
              </Section>
            </>
          )}
        </VStack>
      </div>
    </main>
  );
}
