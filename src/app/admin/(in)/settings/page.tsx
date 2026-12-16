import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { importRoster, saveNumbers, saveSlots, setEntryCode, unbind } from "@/app/admin/actions";
import { Note, PageHead, Section } from "@/components/Page";
import { Area, Field, Num, Submit, Time } from "@/components/ui";
import { rosterCount } from "@/lib/roster";
import { needAdmin } from "@/lib/guard";
import { findDevicesByName } from "@/lib/identity";
import { ROOMS, type RoomId } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { HOURS } from "@/config";

const MSG: Record<string, { ok: boolean; text: string }> = {
  code_saved: { ok: true, text: "입장 코드를 바꿨어요. 모든 학생이 새 코드를 한 번 넣어야 해요(등록한 이름은 그대로)." },
  code_invalid: { ok: false, text: "입장 코드는 숫자 4~6자리로 정해 주세요." },
  slots_saved: { ok: true, text: "시간대를 저장했어요." },
  slots_invalid: { ok: false, text: `시간대를 확인해 주세요. 시각은 09:00처럼, 끝은 시작보다 늦게, 새벽 ${HOURS.close}까지예요.` },
  num_saved: { ok: true, text: "저장했어요." },
  num_invalid: { ok: false, text: "숫자를 확인해 주세요." },
  roster_saved: { ok: true, text: "학생 명단을 바꿨어요. 점호 명렬표에 바로 반영돼요." },
  roster_bad: { ok: false, text: "명단 파일에 틀린 줄이 있어요. 하나도 저장하지 않았어요." },
  roster_big: { ok: false, text: "명단이 너무 커요(1000명, 1MB까지)." },
  unbound: { ok: true, text: "이름 묶음을 풀었어요. 그 학생은 다음에 열 때 호실·이름을 다시 정해요." },
};

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; e?: string; n?: string }> }) {
  const { m, q, e, n } = await searchParams;
  const c = await needAdmin();
  const [slots, cap, th] = await Promise.all([getSetting(c, "slots"), getSetting(c, "gym_capacity"), getSetting(c, "report_threshold")]);
  const rosterN = await rosterCount(c);
  const found = q?.trim() ? await findDevicesByName(c, q.trim()) : [];

  return (
    <main className="page wide">
      <PageHead title="설정" />
      <Note msg={m ? (m === "roster_saved" && n ? { ok: true, text: `학생 ${n}명으로 명단을 바꿨어요. 점호 명렬표에 바로 반영돼요.` } : MSG[m]) : undefined} />
      {m === "roster_bad" && e && <Text type="supporting" color="secondary"><span className="pre">{e}</span></Text>}
      <div className="cols">
        <VStack gap={4}>
          <Section title="특별실 시간대">
            {(Object.keys(ROOMS) as RoomId[]).map((r) => (
              <Card key={r}>
                <form action={saveSlots}>
                  <input type="hidden" name="room" value={r} />
                  <VStack gap={3}>
                    <Heading level={3}>{ROOMS[r].label}</Heading>
                    {[...slots[r], { id: "new1", start: "", end: "" }, { id: "new2", start: "", end: "" }].map((s) => (
                      <div key={s.id} className="slot-row">
                        <Time label="시작" name="start" value={s.start} />
                        <span>~</span>
                        <Time label="끝" name="end" value={s.end} />
                      </div>
                    ))}
                    <Text type="supporting" color="secondary">빈 칸에 쓰면 추가, 두 칸을 다 지우면 삭제돼요. {HOURS.open}보다 이른 시각(예: 00:00~{HOURS.close})은 밤늦은 시간대로 봐요.</Text>
                    <Submit label={`${ROOMS[r].label} 저장`} full />
                  </VStack>
                </form>
              </Card>
            ))}
          </Section>
        </VStack>

        <VStack gap={4}>
          <Section title="학생 명단 (CSV)">
            <Card>
              <form action={importRoster} encType="multipart/form-data">
                <VStack gap={3}>
                  <Text type="supporting" color="secondary">
                    지금 명단 {rosterN}명. 올리면 <b>명단이 통째로 바뀌어요</b>. 한 줄이라도 틀리면 하나도 저장하지 않아요.
                    앱에 등록하지 않은 학생도 점호 명렬표에 나와요. 한 줄에 <b>호실,이름,학년</b>(학년은 비워도 돼요). 첫 줄에 머리글(호실,이름,학년)을 써도 돼요. 엑셀에서 저장한 CSV(한글)도 읽어요.
                  </Text>
                  <input type="file" name="file" accept=".csv,.txt,text/csv,text/plain" />
                  <Area label="또는 여기에 붙여넣기" name="csv" rows={5} placeholder={"224,김민준,1\n224,최도윤,1\n225,이서연,2"} />
                  <Submit label="명단 바꾸기" variant="destructive" full />
                </VStack>
              </form>
            </Card>
          </Section>

          <Section title="입장 코드">
            <Card>
              <form action={setEntryCode}>
                <VStack gap={3}>
                  <Field label="새 코드 (숫자 4~6자리)" name="code" inputMode="numeric" required autoComplete="off"
                    description="바꾸면 모든 학생 기기가 새 코드를 한 번 다시 넣어야 해요. 등록한 호실·이름은 그대로예요." />
                  <Submit label="코드 바꾸기" variant="destructive" full />
                </VStack>
              </form>
            </Card>
          </Section>

          <Section title="숫자">
            <Card>
              <form action={saveNumbers}>
                <VStack gap={3}>
                  <Num label="체력단련실 시간대별 정원 (0 = 제한 없음)" name="gym_capacity" min={0} max={200} value={cap} />
                  <Num label="신고 몇 번이면 자동으로 가릴까요" name="report_threshold" min={1} max={100} value={th} />
                  <Submit label="저장" full />
                </VStack>
              </form>
            </Card>
          </Section>

          <Section title="이름 묶음 풀기">
            <Card>
              <form method="get">
                <VStack gap={3}>
                  <Field label="이름이나 호실로 찾기" name="q" type="search" value={q} placeholder="예: 김민준 또는 224" />
                  <Submit label="찾기" variant="secondary" full />
                </VStack>
              </form>
            </Card>
            {q && (
              <Card padding={1}>
                {found.length === 0 ? <EmptyState isCompact title="찾은 학생이 없어요" /> : (
                  <List hasDividers>
                    {found.map((x) => (
                      <ListItem
                        key={x.deviceId} label={`${x.room}호 ${x.name}`}
                        endContent={
                          <form action={unbind}>
                            <input type="hidden" name="deviceId" value={x.deviceId} />
                            <input type="hidden" name="q" value={q} />
                            <Submit label="풀기" variant="destructive" size="sm" />
                          </form>
                        }
                      />
                    ))}
                  </List>
                )}
              </Card>
            )}
          </Section>
        </VStack>
      </div>
    </main>
  );
}
