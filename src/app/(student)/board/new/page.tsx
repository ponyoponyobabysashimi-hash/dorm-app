import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { writePost } from "@/app/(student)/actions";
import { Note, PageHead } from "@/components/Page";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Area, Check, Submit } from "@/components/ui";
import { needStudent } from "@/lib/guard";

const MSG: Record<string, string> = {
  invalid: "내용을 1~2000자로 써 주세요.",
  photo: "사진을 올리지 못했어요. JPEG 사진 4장까지, 한 장에 1.5MB까지예요.",
  no_identity: "호실과 이름을 먼저 정해 주세요.",
};

export default async function NewPost({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { me } = await needStudent();
  return (
    <main className="page">
      <PageHead back={{ href: "/board", label: "청원" }} />
      <Note msg={m && MSG[m] ? { ok: false, text: MSG[m] } : undefined} />
      <Card>
        <form action={writePost}>
          <VStack gap={4}>
            <Area label="무엇을 바꾸고 싶나요?" name="body" maxLength={2000} required rows={6} placeholder="예: 세탁실 건조기가 하나 더 있었으면 좋겠어요" />
            <PhotoPicker />
            <Check label="익명으로 올리기" name="anonymous" checked />
            <Text type="supporting" color="secondary">
              익명이면 학생들에게는 &lsquo;익명&rsquo;으로 보이지만, 사감선생님은 누가 썼는지({me.room}호 {me.name}) 볼 수 있어요.
              실명이면 모두에게 이름이 보여요. 다른 학생을 놀리거나 괴롭히는 글은 자동으로 가려지고 사감선생님께 알려져요.
            </Text>
            <Submit label="올리기" size="lg" full />
          </VStack>
        </form>
      </Card>
    </main>
  );
}
