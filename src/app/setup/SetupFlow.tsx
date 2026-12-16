"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Bell, Share } from "lucide-react";
import { Field } from "@/components/ui";
import { isIOS, isStandalone, pushSupported, subscribePush } from "@/lib/client/push";
import { bind, saveSubscription } from "./actions";

type Step = "install" | "push" | "name";
const BIND_MSG = {
  invalid: "호실은 세 자리 숫자(예: 224), 이름은 10자 안의 한글·영문으로 적어 주세요.",
  taken: "이미 다른 휴대폰에 등록된 호실·이름이에요. 사감선생님께 말씀해 주세요.",
  already_bound: "이 휴대폰은 이미 이름이 등록되어 있어요.",
} as const;

export function SetupFlow({ vapidKey }: { vapidKey: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [ios, setIos] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);

  useEffect(() => {
    const i = isIOS();
    setIos(i);
    // 아이폰은 사파리와 홈 화면 앱이 따로 저장되므로 설치부터 한다
    setStep(i && !isStandalone() ? "install" : "push");
  }, []);

  async function allowPush() {
    setBusy(true);
    try {
      const sub = await subscribePush(vapidKey, true);
      if (sub) await saveSubscription(sub as never);
    } finally {
      setBusy(false);
      setStep("name");
    }
  }

  async function submitName(f: FormData) {
    setErr("");
    if (!f.get("agree")) return setErr("한 번 정하면 바꿀 수 없다는 내용에 동의해 주세요.");
    setBusy(true);
    const r = await bind(String(f.get("room")), String(f.get("name")));
    setBusy(false);
    if (r === "ok" || r === "already_bound") router.replace("/");
    else setErr(BIND_MSG[r]);
  }

  if (!step) return <main className="gate" />;
  const idx = { install: 0, push: 1, name: 2 }[step];
  const title = (t: string, lead: string) => (
    <VStack gap={2}>
      <Heading level={1} type="display-2">{t}</Heading>
      <Text color="secondary" size="lg">{lead}</Text>
    </VStack>
  );

  return (
    <main className="gate">
      <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= idx ? "on" : ""} />)}</div>

      {step === "install" && (
        <>
          {title("먼저 홈 화면에 추가해 주세요", "아이폰은 홈 화면에 추가한 앱에서만 알림이 와요. 추가한 뒤 홈 화면의 ‘기숙사’로 다시 열어 주세요.")}
          <ol className="how">
            <li>사파리 아래쪽 <b>공유</b> 버튼 <Share size={16} aria-hidden style={{ verticalAlign: -2 }} /> 누르기</li>
            <li>목록에서 <b>홈 화면에 추가</b> 누르기</li>
            <li>홈 화면의 <b>기숙사</b> 아이콘으로 열기</li>
          </ol>
          <div className="foot">
            <Button variant="ghost" width="100%" label="설치하지 않고 계속하기 (알림을 받을 수 없어요)" onClick={() => setStep("push")} />
          </div>
        </>
      )}

      {step === "push" && (
        <>
          {title("알림을 켜 둘까요?", "새 공지, 신청이 거절됐을 때, 민원에 답이 왔을 때 알려 드려요.")}
          <div className="foot">
            <VStack gap={2}>
              {pushSupported() && vapidKey ? (
                <Button variant="primary" size="lg" width="100%" label="알림 켜기" icon={<Bell size="1em" aria-hidden />} isLoading={busy} onClick={allowPush} />
              ) : (
                <Banner status="info" title={ios ? "홈 화면 앱에서 열면 알림을 켤 수 있어요." : "이 브라우저는 알림을 지원하지 않아요."} />
              )}
              <Button size="lg" width="100%" label="나중에" onClick={() => setStep("name")} />
            </VStack>
          </div>
        </>
      )}

      {step === "name" && (
        <>
          {title("호실과 이름을 알려 주세요", "장부에 적던 그대로예요. 예약과 신청에 이 이름이 들어가요.")}
          <form action={submitName}>
            <VStack gap={4}>
              <div className="row2">
                <Field label="호실" name="room" inputMode="numeric" placeholder="224" required />
                <Field label="이름" name="name" placeholder="김민준" required />
              </div>
              <CheckboxInput label="한 번 정하면 바꿀 수 없어요" description="바꾸려면 사감선생님께 말씀드려야 해요." htmlName="agree" value={agree} onChange={(c) => setAgree(c === true)} />
              {err && <Banner status="error" title={err} />}
              <Button type="submit" variant="primary" size="lg" width="100%" label="등록하기" isLoading={busy} />
            </VStack>
          </form>
        </>
      )}
    </main>
  );
}
