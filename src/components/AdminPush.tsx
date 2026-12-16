"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Bell } from "lucide-react";
import { saveAdminSubscription } from "@/app/admin/actions";
import { pushSupported, subscribePush } from "@/lib/client/push";

export function AdminPush({ vapidKey }: { vapidKey: string }) {
  const [state, setState] = useState<"idle" | "on" | "fail">("idle");
  if (state === "on") return <Banner status="success" title="이 기기로 새 민원·신고 알림이 와요." />;
  return (
    <>
      <Button
        size="sm" label="이 기기에서 알림 받기" icon={<Bell size="1em" aria-hidden />}
        clickAction={async () => {
          const s = pushSupported() ? await subscribePush(vapidKey, true).catch(() => null) : null;
          if (!s) return setState("fail");
          await saveAdminSubscription(s as never);
          setState("on");
        }}
      />
      {state === "fail" && <Banner status="error" title="알림을 켜지 못했어요." description="아이폰은 홈 화면에 추가한 뒤 다시 눌러 주세요." />}
    </>
  );
}
