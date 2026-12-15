"use client";

import { useState } from "react";
import { saveAdminSubscription } from "@/app/admin/actions";
import { pushSupported, subscribePush } from "@/lib/client/push";
import { Icon } from "./Icon";

export function AdminPush({ vapidKey }: { vapidKey: string }) {
  const [state, setState] = useState<"idle" | "on" | "fail">("idle");
  if (state === "on") return <p className="notice">이 기기로 새 민원·신고 알림이 와요.</p>;
  return (
    <div className="form-actions" style={{ paddingTop: 12, paddingBottom: 0 }}>
      <button
        className="btn ghost small"
        onClick={async () => {
          const s = pushSupported() ? await subscribePush(vapidKey, true).catch(() => null) : null;
          if (!s) return setState("fail");
          await saveAdminSubscription(s as never);
          setState("on");
        }}
      >
        <Icon name="bell" size={16} />이 기기에서 알림 받기
      </button>
      {state === "fail" && <p className="notice error">알림을 켜지 못했어요. 아이폰은 홈 화면에 추가한 뒤 다시 눌러 주세요.</p>}
    </div>
  );
}
