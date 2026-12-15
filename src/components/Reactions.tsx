"use client";

import { useState, useTransition } from "react";
import { like, reportItem } from "@/app/(student)/actions";
import type { TargetType } from "@/lib/board";
import { Icon } from "./Icon";

export function LikeButton({ type, id, liked, count, label = "좋아요" }: { type: TargetType; id: string; liked: boolean; count: number; label?: string }) {
  const [s, set] = useState({ liked, count });
  const [, start] = useTransition();
  return (
    <button
      className={`link-btn${s.liked ? " on" : ""}`}
      aria-pressed={s.liked}
      aria-label={`${label} ${s.count}`}
      onClick={(e) => {
        e.preventDefault();
        set({ liked: !s.liked, count: s.count + (s.liked ? -1 : 1) });
        start(async () => set((await like(type, id)) ?? { liked, count }));
      }}
    >
      <Icon name="heart" size={18} filled={s.liked} />
      <span className="num">{s.count}</span>
    </button>
  );
}

export function ReportButton({ type, id }: { type: "post" | "comment"; id: string }) {
  const [state, setState] = useState<"idle" | "ask" | "done">("idle");
  if (state === "done") return <span className="link-btn" role="status">신고했어요</span>;
  if (state === "ask")
    return (
      <span className="link-btn" style={{ gap: 8 }}>
        신고할까요?
        <button className="btn small danger" onClick={async (e) => { e.preventDefault(); await reportItem(type, id); setState("done"); }}>신고</button>
        <button className="btn small ghost" onClick={(e) => { e.preventDefault(); setState("idle"); }}>취소</button>
      </span>
    );
  return (
    <button className="link-btn" onClick={(e) => { e.preventDefault(); setState("ask"); }} aria-label="신고">
      <Icon name="flag" size={16} />
    </button>
  );
}
