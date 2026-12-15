import { SubmitButton } from "./SubmitButton";

/** 거절 사유를 적고 거절. 알림창 대신 펼쳐 쓰는 칸 */
export function RejectForm({ action, id }: { action: (f: FormData) => Promise<void>; id: string }) {
  return (
    <details className="reject">
      <summary className="btn small ghost">거절</summary>
      <form action={action} className="reject-form">
        <input type="hidden" name="id" value={id} />
        <input className="input" name="reason" maxLength={200} placeholder="거절 이유 (학생에게 알림으로 가요)" required />
        <SubmitButton small kind="danger">거절하기</SubmitButton>
      </form>
    </details>
  );
}
