// 좌표는 0~100 비율. docs/참고사진/의 안내판 배치도를 따라 찍었다.
export type RoomId = "info" | "seminar" | "gym";
export type Seat = { id: string; label: string; x: number; y: number; w: number; h: number; group?: string };

const STUDY_RULES = ["학습용으로만 사용", "음식물 반입 금지", "어기면 경고·벌점 또는 즉시 퇴실", "이용은 새벽 2시까지"];

// 육각 탁자 한 개의 여섯 자리: 위, 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래, 아래
function hexTable(cx: number, cy: number, ids: [number, number, number, number, number, number], group: string): Seat[] {
  const off: [number, number][] = [[0, -12], [-7, -5], [7, -5], [-7, 5], [7, 5], [0, 12]];
  return ids.map((n, i) => ({ id: `PC${n}`, label: `${n}`, x: cx + off[i][0], y: cy + off[i][1], w: 7, h: 8, group }));
}

const info: Seat[] = [
  ...[1, 2, 3, 4].map((n, i) => ({ id: `ST${n}`, label: `S${n}`, x: 3, y: 15 + i * 15, w: 5, h: 10, group: "스탠딩" })),
  ...[5, 6, 7, 8].map((n, i) => ({ id: `ST${n}`, label: `S${n}`, x: 92, y: 15 + i * 15, w: 5, h: 10, group: "스탠딩" })),
  ...([[5, 11], [6, 21], [7, 39], [8, 53], [9, 68], [10, 81]] as const).map(([n, x]) => ({ id: `NB${n}`, label: `N${n}`, x, y: 4, w: 7, h: 8, group: "노트북" })),
  ...([[1, 13, 89], [2, 26, 89], [3, 64, 89], [4, 78, 89]] as const).map(([n, x, y]) => ({ id: `NB${n}`, label: `N${n}`, x, y, w: 7, h: 8, group: "노트북" })),
  ...hexTable(22, 48, [3, 2, 4, 1, 5, 6], "PC"),
  ...hexTable(47, 48, [9, 8, 10, 7, 11, 12], "PC"),
  ...hexTable(72, 50, [15, 14, 16, 13, 17, 18], "PC"),
];

const seminar: Seat[] = [
  ...([[1, 15, 5], [2, 33, 5], [3, 60, 5], [4, 78, 5]] as const).map(([n, x, y]) => ({ id: `${n}`, label: `${n}`, x, y, w: 12, h: 9 })),
  ...[5, 6, 7, 8, 9].map((n, i) => ({ id: `${n}`, label: `${n}`, x: 8, y: 20 + i * 14, w: 10, h: 10 })),
  ...[10, 11, 12, 13].map((n, i) => ({ id: `${n}`, label: `${n}`, x: 82, y: 20 + i * 14, w: 10, h: 10 })),
  ...([[14, 25, 90], [15, 42, 90]] as const).map(([n, x, y]) => ({ id: `${n}`, label: `${n}`, x, y, w: 12, h: 8 })),
];

export const ROOMS: Record<RoomId, { label: string; seats: Seat[] | null; rules: string[] }> = {
  info: { label: "정보검색실", seats: info, rules: STUDY_RULES },
  seminar: { label: "세미나실", seats: seminar, rules: STUDY_RULES },
  gym: { label: "체력단련실", seats: null, rules: [] },
};

export const isRoomId = (v: string): v is RoomId => v in ROOMS;

/** 사람이 읽는 자리 이름: "PC 3번", "노트북 5번", "12번" */
export function seatName(room: RoomId, seat: string | null): string {
  const s = ROOMS[room].seats?.find((x) => x.id === seat);
  if (!s) return "";
  return s.group ? `${s.group} ${s.id.replace(/\D/g, "")}번` : `${s.label}번`;
}
