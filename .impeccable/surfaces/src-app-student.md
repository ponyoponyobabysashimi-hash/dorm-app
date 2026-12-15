---
version: 1
slug: "src-app-student"
primary_target: "src/app/(student)"
related_targets: ["src/app/enter","src/app/setup"]
---

# 학생 화면 (기숙사앱)

Scope: src/app/(student), src/app/enter, src/app/setup — 휴대폰 웹앱 학생 쪽 전체. Mode: Operate.
Audience/job: 기숙사 학생이 방에서 공지 확인, 특별실 자리 예약, 외출·외박 신청, 공개 청원, 1:1 민원. 06:50 예약 러시, 금요일 외박 몰림.
Constraints: 한국어, 360~430px 폭 우선, 한 손 조작, 계정 없음(입장 코드 → 설치 안내 → 알림 → 이름 등록).

## Direction contract
seed: seed:a03f5bdd2105f895 (user took canon)
THESIS: 요즘 생활 앱의 표준 문법을 흠 없이. 1층에 내려갈 이유를 지우는 화면, 장식이 아니라 상태가 읽히는 화면. 꾸민 세계관은 거절.
OWN-WORLD: 옅은 회청 바탕(#f2f4f6) 위 흰 면, 잉크 #191f28, 보조 글 #4e5968, 강조 파랑 #3182f6 하나. 상태색: 접수 파랑, 거절 빨강 #f04452, 가려짐 회색. 시스템 한글 고딕(Apple SD Gothic Neo/맑은 고딕/Noto Sans KR), 숫자는 tabular. 둥근 16px 면, 그림자 대신 면 대비. 아이콘은 직접 그린 1.75px 선 SVG.
STORY: 학생은 열자마자 오늘 내 신청 상태와 고정 공지를 보고, 탭 두 번 안에 빈자리를 잡거나 외박을 낸다. 거절되면 이유가 같은 자리에 보인다.
FIRST VIEWPORT: 위 제목 "기숙사" + 내 호실·이름, 오늘 내 신청 요약 면(있을 때), 공지 목록(고정 먼저). 아래 고정 탭 5개: 공지·예약·외출·청원·민원.
SIGNATURE: 특별실 배치도. 안내판 그대로의 자리 배치를 화면 폭에 맞춰 그리고, 빈자리 흰색·예약됨 회색·내 자리 파랑 채움. 시간대 칩을 바꾸면 자리 상태만 바뀐다.
RISK: 다른 앱과 구별이 안 될 수 있음 → 배치도와 문구(장부 말투)로만 차이를 만든다.
