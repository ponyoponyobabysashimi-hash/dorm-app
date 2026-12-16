import { Reveal } from "./Reveal";
import { Field, Submit } from "./ui";

/** 거절 사유를 적고 거절 */
export function RejectForm({ action, id }: { action: (f: FormData) => Promise<void>; id: string }) {
  return (
    <Reveal label="거절">
      <form action={action} className="row">
        <input type="hidden" name="id" value={id} />
        <div className="grow"><Field label="거절 이유" hideLabel name="reason" maxLength={200} placeholder="거절 이유 (학생에게 알림으로 가요)" required /></div>
        <Submit label="거절하기" variant="destructive" />
      </form>
    </Reveal>
  );
}
