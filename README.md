# 기숙사 앱

기숙사 학생과 사감선생님이 쓰는 웹앱입니다. 휴대폰에서 홈 화면에 추가해 앱처럼 씁니다.

- **학생**: 공지 보기, 특별실 예약(자리 배치도), 외출·외박 신청, 청원 게시판(동의·댓글), 사감선생님께 1:1 민원
- **사감선생님** (`/admin`): 오늘 한눈에, 신청 거절(이유와 함께 알림), 게시판 관리(가리기·지우기·공식 답변), 민원 답장, 공지, 설정
- 신청은 따로 승인하지 않습니다. 사감선생님은 거절만 할 수 있고, 거절하면 학생에게 알림이 갑니다.
- 계정이 없습니다. 입장 코드를 한 번 넣고, 그 휴대폰에 호실과 이름을 묶습니다.

만든 재료: Next.js 16, React 19, SQLite(`@libsql/client`), 웹 푸시, 화면은 [Astryx](https://github.com/facebook/astryx) 디자인 시스템.

## 처음 실행하기

Node.js 20 이상이 필요합니다.

```bash
npm install
cp .env.example .env.local      # 값 채우기 (아래 표)
npm run dev                     # http://localhost:4330
npm test                        # 시험
```

`.env.local`에 넣는 값 (이 파일은 저장소에 올라가지 않습니다):

| 이름 | 뜻 |
|---|---|
| `SESSION_SECRET` | 32자 이상 아무 문자열. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_PASSWORD` | 사감 화면 비밀번호 |
| `ENTRY_CODE` | 처음 입장 코드(숫자 4~6자리). 이후에는 사감 화면 설정에서 바꿈 |
| `APP_URL` | 내 컴퓨터에서는 `http://localhost:4330` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | 알림용 키. `npx web-push generate-vapid-keys` (없으면 알림만 안 됨) |
| `OPENROUTER_API_KEY` | 게시판 글 AI 검사용 (없으면 검사 없이 올라감) |

DB와 올린 사진은 `data/`에 생기고 저장소에는 올라가지 않습니다.

## 우리 기숙사에 맞게 바꾸기

| 바꿀 것 | 파일 |
|---|---|
| 앱 이름, 학교 이름, 입장 화면 문구 | `src/config.ts` → `APP` |
| 예약이 열리는 시각, 하루 이용이 끝나는 시각 | `src/config.ts` → `HOURS` |
| 특별실 이름과 이용 규칙 | `src/config.ts` → `ROOM_TEXT` |
| 처음 시간대, 체력단련실 정원, 신고 몇 번에 가릴지 | `src/config.ts` (처음 값. 운영 중에는 사감 화면 **설정**에서 바꿈) |
| 특별실 자리 배치도 | `src/lib/rooms.ts` (좌표는 방을 100으로 본 비율. 참고 사진은 `docs/참고사진/`) |
| 색 (강조색, 호박색 점) | `src/app/globals.css` 맨 위 |
| 홈 화면 아이콘 | `public/icon-192.png`, `public/icon-512.png`, `public/badge-96.png` |

특별실을 더하거나 빼려면 `src/lib/rooms.ts`의 `RoomId`, `src/config.ts`의 `ROOM_TEXT`, 그리고 `src/lib/settings.ts`의 `Slots`를 함께 고칩니다.

## 폴더

```
src/config.ts           우리 기숙사 설정
src/app/(student)/      학생 화면 (공지 /, 예약 /rooms, 외출 /out, 청원 /board, 민원 /me)
src/app/admin/          사감 화면
src/app/enter, setup/   입장 코드, 호실·이름 등록
src/components/         화면 부품 (ui.tsx: Astryx 입력칸을 폼에 연결하는 포장)
src/lib/                규칙 (예약, 신청, 게시판, 민원, 알림, 시간). 대부분 *.test.ts 시험이 붙어 있음
deploy/README.md        서버에 올리는 방법
```

## 화면 만들 때 알아 둘 것

- 화면 부품은 Astryx(`@astryxdesign/core`)를 먼저 씁니다. Astryx에 없는 것(아래 탭바, 배치도 등)만 `globals.css`에 둡니다.
- Astryx 입력칸은 값을 상태로만 들고 있습니다. 폼에 넣을 때는 `src/components/ui.tsx`의 `Field`, `Area`, `Check`, `When`, `Time`, `Num`, `Submit`을 씁니다.
- Astryx의 `xstyle` 속성은 쓰지 않습니다(StyleX 빌드 설정이 없음). `className`과 `style`을 씁니다.
- 시간은 모두 한국 시간 기준입니다(`src/lib/time.ts`).

## 서버에 올리기

`deploy/README.md`를 봅니다. 각자 서버 주소 같은 메모는 `*.local.md` 파일(저장소에 안 올라감)에 적어 두면 됩니다.
