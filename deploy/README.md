# dorm.gomaru.cloud 배포

> **결재 전에는 서버에 아무것도 하지 않는다.** 결재 문서: `YC/approvals/2026-12-15-기숙사앱-배포.md`

- 서버: 72.60.193.223 (구클 알리미 `gc.gomaru.cloud`와 같은 VPS), 접속: `ssh -i ~/.ssh/id_ed25519 root@72.60.193.223`
- 코드 위치: `/opt/dorm`
- 실행: pm2 프로세스 `dorm` (`pm2 ls`, `pm2 logs dorm`)
  - `next start -H 127.0.0.1 -p 3050` (밖에서는 직접 못 들어오고 nginx를 거친다. 구클 알리미는 3040)
- 설정: `/opt/dorm/.env.production.local` (서버에만, 권한 600). 항목은 `.env.example` 참고
- DB: `/opt/dorm/data/dorm.db`, 사진: `/opt/dorm/data/uploads/`
- 앞단: nginx `/etc/nginx/sites-available/dorm.gomaru.cloud` → 127.0.0.1:3050, HTTPS는 certbot
- 오래된 기록 정리: 앱 안에서 자동(켤 때 1번 + 24시간마다). 예약 30일, 외출·외박 180일 지나면 지움. 게시판·민원은 안 지움
- 백업: 매일 새벽 4시 `sqlite3 .backup`으로 `/opt/dorm/backup/`에 7일치

## 처음 한 번 (결재 뒤)
```
# 1) 코드 올리기 (내 컴퓨터, SP/기숙사앱 폴더에서)
ssh -i ~/.ssh/id_ed25519 root@72.60.193.223 'mkdir -p /opt/dorm/data /opt/dorm/backup'
tar czf - --exclude=node_modules --exclude=.next --exclude=data --exclude='.env*' --exclude=.superpowers --exclude=.git . \
  | ssh -i ~/.ssh/id_ed25519 root@72.60.193.223 'tar xzf - -C /opt/dorm'

# 2) 설정 파일 (서버에서 직접 쓴다. 값은 대화·저장소에 남기지 않는다)
nano /opt/dorm/.env.production.local && chmod 600 /opt/dorm/.env.production.local

# 3) 빌드·실행
cd /opt/dorm && npm ci && npm run build
pm2 start npm --name dorm -- start -- -H 127.0.0.1 -p 3050 && pm2 save
```

## nginx (구클 알리미에 영향 없게)
```
cp -a /etc/nginx /root/nginx-backup-$(date +%Y%m%d-%H%M)     # 바꾸기 전 백업
cat > /etc/nginx/sites-available/dorm.gomaru.cloud <<'NGINX'
server {
  listen 80;
  server_name dorm.gomaru.cloud;
  client_max_body_size 8m;   # 사진 4장(장당 1.5MB) + 글
  location / {
    proxy_pass http://127.0.0.1:3050;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;   # 입장 코드 잠금이 이 값을 쓴다. 학생이 보낸 값을 이어 붙이지 않게 덮어쓴다
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
NGINX
ln -s /etc/nginx/sites-available/dorm.gomaru.cloud /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx          # nginx -t가 실패하면 reload하지 말고 백업으로 되돌린다
certbot --nginx -d dorm.gomaru.cloud        # HTTPS + 자동 갱신
```

## 백업 cron
```
apt-get install -y sqlite3
cat > /etc/cron.d/dorm-backup <<'CRON'
CRON_TZ=Asia/Seoul
0 4 * * * root sqlite3 /opt/dorm/data/dorm.db ".backup /opt/dorm/backup/dorm-$(date +\%a).db"
CRON
```
요일 이름으로 덮어써서 7일치만 남는다. 사진 폴더는 하루 1번 `rsync -a /opt/dorm/data/uploads/ /opt/dorm/backup/uploads/`를 같은 파일에 추가해도 된다.

## 코드 업데이트
```
tar czf - --exclude=node_modules --exclude=.next --exclude=data --exclude='.env*' --exclude=.superpowers --exclude=.git . \
  | ssh -i ~/.ssh/id_ed25519 root@72.60.193.223 'tar xzf - -C /opt/dorm'
ssh -i ~/.ssh/id_ed25519 root@72.60.193.223 'cd /opt/dorm && npm ci && npm run build && pm2 restart dorm'
```

## 사감 기기
- 사감 화면: `https://dorm.gomaru.cloud/admin` (비밀번호는 `.env.production.local`의 `ADMIN_PASSWORD`)
- 알림을 받으려면 사감 휴대폰에서 홈 화면에 추가 → `/admin` → "이 기기에서 알림 받기"
