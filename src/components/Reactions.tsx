"use client";

import { useState, useTransition } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Flag, Heart } from "lucide-react";
import { like, reportItem } from "@/app/(student)/actions";
import type { TargetType } from "@/lib/board";

export function LikeButton({ type, id, liked, count, label = "좋아요" }: { type: TargetType; id: string; liked: boolean; count: number; label?: string }) {
  const [s, set] = useState({ liked, count });
  const [, start] = useTransition();
  return (
    <Button
      variant="ghost" size="sm" label={`${label} ${s.count}`} aria-pressed={s.liked}
      icon={<Heart size="1em" aria-hidden fill={s.liked ? "#e04b35" : "none"} color={s.liked ? "#e04b35" : "currentColor"} />}
      onClick={() => {
        set({ liked: !s.liked, count: s.count + (s.liked ? -1 : 1) });
        start(async () => set((await like(type, id)) ?? { liked, count }));
      }}
    />
  );
}

export function ReportButton({ type, id }: { type: "post" | "comment"; id: string }) {
  const [state, setState] = useState<"idle" | "ask" | "done">("idle");
  if (state === "done") return <span role="status" style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>신고했어요</span>;
  if (state === "ask")
    return (
      <span className="row">
        <Button size="sm" variant="destructive" label="신고하기" onClick={async () => { await reportItem(type, id); setState("done"); }} />
        <Button size="sm" variant="ghost" label="취소" onClick={() => setState("idle")} />
      </span>
    );
  return <Button size="sm" variant="ghost" isIconOnly label="신고" icon={<Flag size="1em" aria-hidden />} onClick={() => setState("ask")} />;
}
