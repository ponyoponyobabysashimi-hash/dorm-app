// 우리 기숙사에 맞게 바꾸는 곳. 학교·앱 이름, 특별실 이름과 규칙, 처음 시간대, 예약 시간을 여기서 정한다.
// 시간대·체력단련실 정원·신고 기준은 처음 값일 뿐이고, 운영 중에는 사감 화면 '설정'에서 바꾼다.
// 자리 배치도(좌석 위치)는 src/lib/rooms.ts, 색은 src/app/globals.css 맨 위, 아이콘은 public/ 에 있다.

export const APP = {
  name: "기숙사", // 홈 화면 아이콘 아래 이름, 탭 제목
  school: "대전외고", // 왼쪽 메뉴 제목 아래 작은 글씨
  description: "기숙사 공지·특별실 예약·외출외박 신청",
  footer: "학교 공식 앱이 아니에요. 기숙사 학생이 만든 장부 대신 쓰는 앱이에요.", // 입장 화면 맨 아래
  themeColor: "#f2f3f6", // 휴대폰 상단 막대 색 (globals.css 바탕색과 맞춘다)
};

/** 예약이 열리는 시각과 하루 이용이 끝나는 시각(다음 날 새벽). HH:MM, 한국 시간 */
export const HOURS = { open: "06:50", close: "02:00" };

const STUDY_RULES = ["학습용으로만 사용", "음식물 반입 금지", "어기면 경고·벌점 또는 즉시 퇴실", "이용은 새벽 2시까지"];

/** 특별실 이름과 화면 아래 규칙. 방을 더하거나 빼려면 src/lib/rooms.ts 의 RoomId·좌석도 함께 고친다 */
export const ROOM_TEXT = {
  info: { label: "정보검색실", rules: STUDY_RULES },
  seminar: { label: "세미나실", rules: STUDY_RULES },
  gym: { label: "체력단련실", rules: [] as string[] },
};

/** 처음 시간대(세 방 모두 같음). 새벽 시각(open보다 이른 시각)은 그날 밤에서 이어지는 시간으로 본다 */
export const DEFAULT_SLOTS = [
  { id: "s1", start: "21:00", end: "22:00" },
  { id: "s2", start: "22:00", end: "23:30" },
  { id: "s3", start: "00:00", end: "01:00" },
  { id: "s4", start: "01:00", end: "02:00" },
];

export const DEFAULT_GYM_CAPACITY = 8; // 체력단련실 한 시간대 최대 인원 (0 = 제한 없음)
export const DEFAULT_REPORT_THRESHOLD = 5; // 신고가 이만큼 쌓이면 글을 자동으로 가림

export const ROLLCALL_TIME = "23:30"; // 점호 명렬표를 처음 열 때 기준 시각 (사감 화면에서 바꿔 볼 수 있음)

export const OVERDUE_GRACE_MIN = 10; // 돌아올 시간이 지나고 이만큼(분) 기다려도 복귀 확인이 안 되면 알림
/** 상벌점 단계. 현재 벌점(벌점 합 - 상점 합, 0 밑으로는 안 내려감)이 `at` 이상이면 사감 화면에 대상이라고 뜬다.
 *  뜨기만 할 뿐, 주의·경고·명령퇴사는 사감선생님이 직접 준다. 숫자는 예시이니 학교 규정에 맞게 고칠 것. */
export const POINT_STAGES = [
  { at: 5, label: "주의 대상" },
  { at: 10, label: "경고 대상" },
  { at: 15, label: "명령퇴사 검토" },
];
export const POINT_VIEW_MINUTES = 30; // 사감이 '보여주기'를 누르면 학생이 상벌점을 볼 수 있는 시간
export const MAX_POINT = 20; // 한 번에 줄 수 있는 점수 상한

