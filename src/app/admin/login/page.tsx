import { redirect } from "next/navigation";
import { login } from "@/app/admin/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { isAdmin } from "@/lib/session";

const MSG: Record<string, string> = {
  wrong: "비밀번호가 맞지 않아요.",
  locked: "여러 번 틀려서 10분 동안 잠겼어요.",
};

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { m } = await searchParams;
  return (
    <main className="gate">
      <h1>사감선생님</h1>
      <p className="lead">관리 비밀번호를 넣어 주세요.</p>
      <form action={login}>
        <input className="input" type="password" name="password" autoComplete="current-password" required autoFocus aria-label="비밀번호" />
        {m && MSG[m] && <p className="notice error" role="alert" style={{ margin: "12px 0 0" }}>{MSG[m]}</p>}
        <div style={{ marginTop: 20 }}><SubmitButton block>들어가기</SubmitButton></div>
      </form>
    </main>
  );
}
