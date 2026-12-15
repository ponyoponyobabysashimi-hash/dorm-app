import Link from "next/link";
import { writePost } from "@/app/(student)/actions";
import { Icon } from "@/components/Icon";
import { PhotoPicker } from "@/components/PhotoPicker";
import { SubmitButton } from "@/components/SubmitButton";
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
    <main>
      <header className="top"><Link href="/board" className="back"><Icon name="back" />청원</Link></header>
      {m && MSG[m] && <p className="notice error" role="alert">{MSG[m]}</p>}
      <form action={writePost} className="card stack" style={{ marginTop: 12 }}>
        <label className="field">
          <span>무엇을 바꾸고 싶나요?</span>
          <textarea className="textarea" name="body" maxLength={2000} required autoFocus placeholder="예: 세탁실 건조기가 하나 더 있었으면 좋겠어요" />
        </label>
        <PhotoPicker />
        <label className="check"><input type="checkbox" name="anonymous" value="1" defaultChecked />익명으로 올리기</label>
        <p className="meta" style={{ marginTop: 0 }}>
          익명이면 학생들에게는 &lsquo;익명&rsquo;으로 보이지만, 사감선생님은 누가 썼는지({me.room}호 {me.name}) 볼 수 있어요.
          실명이면 모두에게 이름이 보여요. 다른 학생을 놀리거나 괴롭히는 글은 자동으로 가려지고 사감선생님께 알려져요.
        </p>
        <SubmitButton block>올리기</SubmitButton>
      </form>
    </main>
  );
}
