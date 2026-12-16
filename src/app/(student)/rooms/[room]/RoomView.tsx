"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Section } from "@/components/Page";
import { LinkTabs } from "@/components/ui";
import { cancelSeat, reserveSeat } from "@/app/(student)/actions";
import type { BoardItem, MyReservation } from "@/lib/reservations";
import { seatName, type RoomId, type Seat } from "@/lib/rooms";
import type { Slot } from "@/lib/settings";

const ROOM_TABS: { id: RoomId; label: string }[] = [
  { id: "info", label: "정보검색실" },
  { id: "seminar", label: "세미나실" },
  { id: "gym", label: "체력단련실" },
];

const WHY: Record<string, string> = {
  closed: "지금은 예약할 수 없는 시간이에요. 06:50부터 그날 예약이 열려요.",
  no_identity: "호실과 이름을 먼저 정해 주세요.",
  bad_seat: "없는 자리예요. 새로고침해 주세요.",
  bad_slot: "시간대가 바뀌었어요. 새로고침해 주세요.",
  taken: "방금 다른 학생이 예약했어요. 다른 자리를 골라 주세요.",
  overlap: "이 시간에 이미 다른 예약이 있어요. 한 시간대에는 한 곳만 예약할 수 있어요.",
  full: "이 시간대는 정원이 다 찼어요.",
};

type Props = {
  room: RoomId; label: string; seats: Seat[] | null; rules: string[];
  slots: (Slot & { past: boolean })[]; slotId: string; open: boolean;
  taken: BoardItem[]; mine: MyReservation[]; allSlots: Slot[]; cap: number; // 0 = 정원 없음
};

export function RoomView(p: Props) {
  const router = useRouter();
  const [pick, setPick] = useState<string | null | undefined>(undefined); // undefined = 시트 닫힘, null = 체단실
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();

  // 다른 학생의 예약이 보이도록 5초마다 새로 받는다
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router]);

  const slot = p.slots.find((s) => s.id === p.slotId);
  const takenBy = new Map(p.taken.map((t) => [t.seat ?? "", t]));
  const myHere = p.taken.find((t) => t.mine);
  const full = p.cap > 0 && p.taken.length >= p.cap;
  const slotText = (id: string) => {
    const s = p.allSlots.find((x) => x.id === id);
    return s ? `${s.start}~${s.end}` : "";
  };
  const seatLabel = (id: string | null) => seatName(p.room, id);

  function confirm() {
    const seat = pick ?? null;
    start(async () => {
      const r = await reserveSeat(p.room, seat, p.slotId);
      setPick(undefined);
      setMsg(r.ok ? { ok: true, text: "예약했어요." } : { ok: false, text: WHY[r.reason] ?? "예약하지 못했어요." });
      router.refresh();
    });
  }

  function cancel(id: string) {
    start(async () => {
      await cancelSeat(id);
      setMsg({ ok: true, text: "예약을 취소했어요." });
      router.refresh();
    });
  }

  return (
    <main className="page">
      <header className="page-head"><Heading level={1} type="display-3">특별실 예약</Heading></header>
      <LinkTabs label="특별실" value={p.room} tabs={ROOM_TABS.map((t) => ({ value: t.id, label: t.label, href: `/rooms/${t.id}` }))} />

      {p.slots.length === 0 ? (
        <Card><EmptyState isCompact title="아직 정해진 시간대가 없어요" /></Card>
      ) : (
        <nav className="slots" aria-label="시간대">
          {p.slots.map((s) => (
            <Button
              key={s.id} size="sm" href={`/rooms/${p.room}?s=${s.id}`}
              variant={s.id === p.slotId ? "primary" : s.past ? "ghost" : "secondary"}
              label={`${s.start}~${s.end}`} aria-current={s.id === p.slotId ? "true" : undefined}
            />
          ))}
        </nav>
      )}

      {msg && <Banner status={msg.ok ? "success" : "error"} title={msg.text} />}
      {!p.open && <Banner status="info" title="지금은 예약 시간이 아니에요." description="매일 06:50에 그날 예약이 열려요." />}

      {slot && p.seats && (
        <Card>
          <VStack gap={4}>
            <div className={`map ${p.room}`} role="group" aria-label={`${p.label} 자리 배치도, ${slot.start}~${slot.end}`}>
              {p.seats.map((s) => {
                const t = takenBy.get(s.id);
                const cls = t ? (t.mine ? "seat mine" : "seat taken") : pick === s.id ? "seat sel" : "seat";
                return (
                  <button
                    key={s.id}
                    className={cls}
                    style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
                    disabled={!!t || slot.past || !p.open}
                    aria-label={`${s.group ? s.group + " " : ""}${s.label}번 ${t ? (t.mine ? "내 자리" : "예약됨") : "빈자리"}`}
                    onClick={() => { setMsg(null); setPick(s.id); }}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
            <div className="legend"><span><i />빈자리</span><span><i className="t" />예약됨</span><span><i className="m" />내 자리</span></div>
          </VStack>
        </Card>
      )}

      {slot && !p.seats && (
        <Section title={`${slot.start}~${slot.end} 신청 ${p.taken.length}명${p.cap ? ` / 정원 ${p.cap}명` : ""}`}>
          <Card padding={1}>
            {p.taken.length ? (
              <List hasDividers>
                {p.taken.map((t) => (
                  <ListItem key={t.id} label={`${t.roomNo}호 ${t.name}`} endContent={t.mine ? <Badge label="나" variant="warning" /> : undefined} />
                ))}
              </List>
            ) : (
              <EmptyState isCompact title="아직 신청한 학생이 없어요" />
            )}
          </Card>
          {!myHere && (
            <Button
              variant="primary" size="lg" width="100%" label={full ? "정원이 다 찼어요" : "이 시간 신청하기"}
              isDisabled={busy || slot.past || !p.open || full} onClick={() => { setMsg(null); setPick(null); }}
            />
          )}
        </Section>
      )}

      {p.rules.length > 0 && <ul className="rules">{p.rules.map((r) => <li key={r}>{r}</li>)}</ul>}

      {p.mine.length > 0 && (
        <Section title={`오늘 내 ${p.label} 예약`}>
          <Card padding={1}>
            <List hasDividers>
              {p.mine.map((m) => (
                <ListItem
                  key={m.id}
                  label={`${m.seat ? `${seatLabel(m.seat)} ` : ""}${slotText(m.slotId)}`}
                  description={m.status === "rejected" ? `거절 이유: ${m.rejectReason}` : undefined}
                  endContent={m.status === "rejected"
                    ? <Badge label="거절됨" variant="error" />
                    : <Button size="sm" label="취소" isDisabled={busy} onClick={() => cancel(m.id)} />}
                />
              ))}
            </List>
          </Card>
        </Section>
      )}

      <BottomSheet isOpen={pick !== undefined && !!slot} onOpenChange={(o) => { if (!o) setPick(undefined); }} label="예약 확인" height="hug" purpose="form">
        {slot && (
          <VStack gap={2}>
            <Heading level={3} type="display-3">{p.label}{pick ? ` ${seatLabel(pick)}` : ""} 예약할까요?</Heading>
            <Text color="secondary" size="lg">오늘 {slot.start}~{slot.end}</Text>
            <div className="sheet-btns">
              <Button size="lg" label="닫기" onClick={() => setPick(undefined)} />
              <Button size="lg" variant="primary" label="예약하기" isLoading={busy} onClick={confirm} />
            </div>
          </VStack>
        )}
      </BottomSheet>
    </main>
  );
}
