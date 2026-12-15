"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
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

  return (
    <main className="gate">
      <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= idx ? "on" : ""} />)}</div>

      {step === "install" && (
        <>
          <h1>먼저 홈 화면에 추가해 주세요</h1>
          <p className="lead">아이폰은 홈 화면에 추가한 앱에서만 알림이 와요. 추가한 뒤 홈 화면의 &lsquo;기숙사&rsquo;로 다시 열어 주세요.</p>
          <ol className="how">
            <li><span>사파리 아래쪽 <b>공유</b> 버튼 <Icon name="share" size={18} /> 누르기</span></li>
            <li>목록에서 <b>홈 화면에 추가</b> 누르기</li>
            <li>홈 화면의 <b>기숙사</b> 아이콘으로 열기</li>
          </ol>
          <div className="foot">
            <button className="link-btn" onClick={() => setStep("push")}>설치하지 않고 계속하기 (알림을 받을 수 없어요)</button>
          </div>
        </>
      )}

      {step === "push" && (
        <>
          <h1>알림을 켜 둘까요?</h1>
          <p className="lead">새 공지, 신청이 거절됐을 때, 민원에 답이 왔을 때 알려 드려요.</p>
          <div className="foot stack">
            {pushSupported() && vapidKey ? (
              <button className="btn block" onClick={allowPush} disabled={busy}><Icon name="bell" size={20} />알림 켜기</button>
            ) : (
              <p className="notice" style={{ margin: 0 }}>{ios ? "홈 화면 앱에서 열면 알림을 켤 수 있어요." : "이 브라우저는 알림을 지원하지 않아요."}</p>
            )}
            <button className="btn ghost block" onClick={() => setStep("name")}>나중에</button>
          </div>
        </>
      )}

      {step === "name" && (
        <>
          <h1>호실과 이름을 알려 주세요</h1>
          <p className="lead">장부에 적던 그대로예요. 예약과 신청에 이 이름이 들어가요.</p>
          <form action={submitName}>
            <div className="row2">
              <label className="field"><span>호실</span><input className="input num" name="room" inputMode="numeric" maxLength={3} placeholder="224" required /></label>
              <label className="field"><span>이름</span><input className="input" name="name" maxLength={10} placeholder="김민준" required /></label>
            </div>
            <label className="check" style={{ marginTop: 18 }}><input type="checkbox" name="agree" />한 번 정하면 바꿀 수 없어요. 바꾸려면 사감선생님께 말씀드려야 해요.</label>
            {err && <p className="notice error" role="alert" style={{ margin: "14px 0 0" }}>{err}</p>}
            <button className="btn block" style={{ marginTop: 20 }} disabled={busy}>등록하기</button>
          </form>
        </>
      )}
    </main>
  );
}
