import { notFound } from "next/navigation";
import { needStudent } from "@/lib/guard";
import { myReservations, nowMinutes, roomBoard, slotMinutes } from "@/lib/reservations";
import { isRoomId, ROOMS } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";
import { bookingOpen, opDay } from "@/lib/time";
import { RoomView } from "./RoomView";

export default async function RoomPage({ params, searchParams }: { params: Promise<{ room: string }>; searchParams: Promise<{ s?: string }> }) {
  const { room } = await params;
  const { s } = await searchParams;
  if (!isRoomId(room)) notFound();
  const { c, deviceId } = await needStudent();
  const now = new Date();
  const day = opDay(now);
  const [slots, cap, board, mine] = await Promise.all([getSetting(c, "slots"), getSetting(c, "gym_capacity"), roomBoard(c, room, day, deviceId), myReservations(c, deviceId, day)]);
  const list = slots[room];
  const nm = nowMinutes(now);
  const chips = list.map((x) => ({ ...x, past: slotMinutes(x)[1] <= nm }));
  const current = chips.find((x) => x.id === s) ?? chips.find((x) => !x.past) ?? chips[0];

  return (
    <RoomView
      room={room}
      label={ROOMS[room].label}
      seats={ROOMS[room].seats}
      rules={ROOMS[room].rules}
      slots={chips}
      slotId={current?.id ?? ""}
      open={bookingOpen(now)}
      taken={current ? board.filter((b) => b.startMin < slotMinutes(current)[1] && b.endMin > slotMinutes(current)[0]) : []}
      mine={mine.filter((m) => m.room === room && m.status !== "cancelled")}
      allSlots={list}
      cap={room === "gym" ? cap : 0}
    />
  );
}
