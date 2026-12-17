import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { requestPoints } from "@/app/(student)/actions";
import { Submit } from "@/components/ui";
import { POINT_STAGES, POINT_VIEW_MINUTES } from "@/config";
import { localDateTime } from "@/lib/format";
import { myLatestRequest, summary } from "@/lib/points";
import { kstLocal } from "@/lib/time";
import type { Client } from "@libsql/client";

/** 홈 위에 놓는 작은 카드. 사감선생님이 열어 준 동안에만 상벌점을 보여준다 */
export async function PointsCard({ c, deviceId, room, name, now }: { c: Client; deviceId: string; room: string; name: string; now: Date }) {
  const req = await myLatestRequest(c, deviceId, now);

  if (!req?.open) {
    // 열려 있지 않으면 상벌점 내용은 읽지도 않는다
    return (
      <Card>
        <form action={requestPoints}>
          <div className="row" style={{ justifyContent: "space-between", gap: 12 }}>
            <VStack gap={1}>
              <Text weight="semibold">내 상벌점</Text>
              <Text type="supporting" color="secondary">
                {req?.status === "pending" ? "사감선생님 확인을 기다리는 중이에요."
                  : req?.status === "declined" ? "지난 요청은 거절됐어요. 사감선생님께 직접 물어봐 주세요."
                  : `보고 싶으면 요청해 주세요. 열어 주시면 ${POINT_VIEW_MINUTES}분 동안 볼 수 있어요.`}
              </Text>
            </VStack>
            {req?.status === "pending" ? <Badge label="요청함" /> : <Submit label={req?.status === "declined" ? "다시 요청" : "보여달라고 요청"} variant="secondary" size="sm" />}
          </div>
        </form>
      </Card>
    );
  }

  const s = await summary(c, room, name);
  const next = [...POINT_STAGES].sort((a, b) => a.at - b.at).find((x) => x.at > s.current);
  const worst = s.actions.find((a) => a.kind === "명령퇴사") ?? s.actions.find((a) => a.kind === "경고") ?? s.actions[0];
  const recent = s.entries.slice(0, 5);
  return (
    <Card>
      <VStack gap={3}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <Text weight="semibold">내 상벌점</Text>
          <Text type="supporting" color="secondary">{kstLocal(new Date(req.viewUntil!)).slice(11, 16)}까지 볼 수 있어요</Text>
        </div>
        {worst && <Banner status="error" title={`${worst.kind}을(를) 받았어요`} description={worst.reason} />}
        <div className="stats">
          <div className="stat"><b>{s.merit}</b><span>상점</span></div>
          <div className={`stat${s.demerit > 0 ? " hot" : ""}`}><b>{s.demerit}</b><span>벌점</span></div>
          <div className={`stat${s.current > 0 ? " hot" : ""}`}><b>{s.current}</b><span>현재 벌점</span></div>
        </div>
        <Text type="supporting" color="secondary">
          현재 벌점 = 벌점 − 상점. {s.stage ? `지금 '${s.stage}'이에요. ` : ""}
          {next ? `${next.at}점이 되면 '${next.label}'이 돼요.` : "가장 높은 단계예요."}
        </Text>
        {recent.length > 0 && (
          <List hasDividers>
            {recent.map((e) => (
              <ListItem
                key={e.id}
                label={`${e.kind}${e.amount ? ` ${e.amount}점` : ""}${e.voided ? " (취소됨)" : ""}`}
                description={<>{e.reason}<br />{localDateTime(kstLocal(new Date(e.createdAt)))}</>}
              />
            ))}
          </List>
        )}
        {s.entries.length > recent.length && <Text type="supporting" color="secondary">최근 {recent.length}건만 보여요.</Text>}
      </VStack>
    </Card>
  );
}
