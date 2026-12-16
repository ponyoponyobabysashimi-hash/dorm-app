import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { confirmReturnAction } from "@/app/admin/actions";
import { localDateTime } from "@/lib/format";
import type { Outing } from "@/lib/outings";
import { Submit } from "./ui";

/** 돌아올 시간이 지났는데 복귀 확인이 안 된 학생. 돌아온 걸 보면 "복귀 확인"을 누른다 */
export function OverdueList({ list, back }: { list: Outing[]; back: string }) {
  if (!list.length) return null;
  return (
    <Card padding={1}>
      <List hasDividers>
        {list.map((o) => (
          <ListItem
            key={o.id} align="start"
            label={`${o.roomNo}호 ${o.name}, ${o.kind} ${o.reason}`}
            description={`${localDateTime(o.returnAt)}까지 돌아오기로 했어요`}
            endContent={
              <form action={confirmReturnAction}>
                <input type="hidden" name="id" value={o.id} />
                <input type="hidden" name="back" value={back} />
                <Submit label="복귀 확인" size="sm" />
              </form>
            }
          />
        ))}
      </List>
    </Card>
  );
}
