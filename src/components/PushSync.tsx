"use client";

import { useEffect } from "react";
import { subscribePush } from "@/lib/client/push";
import { saveSubscription } from "@/app/setup/actions";

/** 이미 알림을 허용한 기기는 열 때마다 구독을 서버에 다시 맞춘다(구독이 바뀌는 경우 대비) */
export function PushSync({ vapidKey }: { vapidKey: string }) {
  useEffect(() => {
    subscribePush(vapidKey, false).then((s) => s && saveSubscription(s as never)).catch(() => undefined);
  }, [vapidKey]);
  return null;
}
