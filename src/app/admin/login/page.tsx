import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { redirect } from "next/navigation";
import { login } from "@/app/admin/actions";
import { Note } from "@/components/Page";
import { Field, Submit } from "@/components/ui";
import { isAdmin } from "@/lib/session";
import { APP } from "@/config";

const MSG: Record<string, string> = {
  wrong: "비밀번호가 맞지 않아요.",
  locked: "여러 번 틀려서 10분 동안 잠겼어요.",
};

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { m } = await searchParams;
  return (
    <main className="gate">
      <span className="brand">{APP.name} 관리</span>
      <VStack gap={2}>
        <Heading level={1} type="display-2">사감선생님</Heading>
        <Text color="secondary" size="lg">관리 비밀번호를 넣어 주세요.</Text>
      </VStack>
      <form action={login}>
        <VStack gap={4}>
          <Field label="비밀번호" name="password" type="password" autoComplete="current-password" required autoFocus />
          <Note msg={m && MSG[m] ? { ok: false, text: MSG[m] } : undefined} />
          <Submit label="들어가기" size="lg" full />
        </VStack>
      </form>
    </main>
  );
}
