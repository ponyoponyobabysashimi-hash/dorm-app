import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { ChevronLeft } from "lucide-react";

/** 쪽 머리: 제목(또는 뒤로 가기)과 오른쪽 내용 */
export function PageHead({ title, back, right }: { title?: string; back?: { href: string; label: string }; right?: React.ReactNode }) {
  return (
    <header className="page-head">
      {back ? (
        <Button variant="ghost" href={back.href} label={back.label} icon={<ChevronLeft size="1em" aria-hidden />} />
      ) : (
        <Heading level={1} type="display-3">{title}</Heading>
      )}
      {right}
    </header>
  );
}

/** 처리 결과 한 줄 */
export function Note({ msg }: { msg?: { ok: boolean; text: string } }) {
  if (!msg) return null;
  return <Banner status={msg.ok ? "success" : "error"} title={msg.text} />;
}

/** 구역 제목 */
export function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sec">
      <div className="sec-head">
        <Heading level={2} color="secondary">{title}</Heading>
        {right}
      </div>
      {children}
    </section>
  );
}
