import { redirect } from "next/navigation";
import { deviceValid } from "@/lib/access";
import { ready } from "@/lib/db";
import { currentDevice } from "@/lib/session";
import { enter } from "./actions";

const MSG: Record<string, string> = {
  wrong: "코드가 맞지 않아요. 사감실 앞에 붙은 코드를 다시 확인해 주세요.",
  locked: "여러 번 틀려서 10분 동안 입력할 수 없어요. 잠시 뒤에 다시 해 주세요.",
};

export default async function EnterPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const dev = await currentDevice();
  if (dev && (await deviceValid(await ready(), dev))) redirect("/");
  const { m } = await searchParams;
  return (
    <main className="gate">
      <span className="brand">기숙사</span>
      <h1>입장 코드를 넣어 주세요</h1>
      <p className="lead">사감실 앞에 붙어 있어요. 이 휴대폰에서는 한 번만 넣으면 돼요.</p>
      <form action={enter}>
        <label className="field">
          <span>입장 코드</span>
          <input className="input code-input" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} required autoFocus />
        </label>
        {m && MSG[m] && <p className="notice error" role="alert" style={{ margin: "12px 0 0" }}>{MSG[m]}</p>}
        <button className="btn block" style={{ marginTop: 20 }}>들어가기</button>
      </form>
      <p className="foot">
        학교 공식 앱이 아니에요. 기숙사 학생이 만든 장부 대신 쓰는 앱이에요.
        <br /><a href="/admin">사감선생님 관리 화면</a>
      </p>
    </main>
  );
}
