import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { redirect } from "next/navigation";
import { Note } from "@/components/Page";
import { Field, Submit } from "@/components/ui";
import { deviceValid } from "@/lib/access";
import { ready } from "@/lib/db";
import { currentDevice } from "@/lib/session";
import { enter } from "./actions";
import { APP } from "@/config";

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
      <span className="brand">{APP.name}</span>
      <VStack gap={2}>
        <Heading level={1} type="display-2">입장 코드를 넣어 주세요</Heading>
        <Text color="secondary" size="lg">사감실 앞에 붙어 있어요. 이 휴대폰에서는 한 번만 넣으면 돼요.</Text>
      </VStack>
      <form action={enter}>
        <VStack gap={4}>
          <Field label="입장 코드" name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus />
          <Note msg={m && MSG[m] ? { ok: false, text: MSG[m] } : undefined} />
          <Submit label="들어가기" size="lg" full />
        </VStack>
      </form>
      <p className="foot">
        {APP.footer}
        <br /><a href="/admin">사감선생님 관리 화면</a>
      </p>
    </main>
  );
}
