import { EmptyState } from "@astryxdesign/core/EmptyState";
import { sendMessage } from "@/app/(student)/actions";
import { Note, PageHead } from "@/components/Page";
import { Composer, Thread } from "@/components/Thread";
import { Banner } from "@astryxdesign/core/Banner";
import { myThread } from "@/lib/complaints";
import { needStudent } from "@/lib/guard";

const MSG: Record<string, string> = {
  invalid: "내용을 1~2000자로 써 주세요.",
  photo: "사진을 올리지 못했어요. JPEG 사진 4장까지, 한 장에 1.5MB까지예요.",
  no_identity: "호실과 이름을 먼저 정해 주세요.",
};

export default async function Me({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { c, deviceId, me } = await needStudent();
  const msgs = await myThread(c, deviceId);
  return (
    <main className="page">
      <PageHead title="사감선생님께" right={<span className="me">{me.room}호 {me.name}</span>} />
      <Banner status="info" title="여기 쓴 글은 사감선생님만 봐요." description={`이름(${me.room}호 ${me.name})이 함께 전해져요.`} />
      <Note msg={m && MSG[m] ? { ok: false, text: MSG[m] } : undefined} />
      <Thread
        msgs={msgs} mine={(x) => !x.fromAdmin} them="사감선생님"
        empty={<EmptyState isCompact title="궁금한 점이나 불편한 점을 편하게 적어 주세요" />}
      />
      <Composer action={sendMessage} photo label="메시지 쓰기" />
    </main>
  );
}
