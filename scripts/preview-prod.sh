#!/usr/bin/env bash
# 맥에서 "운영 모드" 미리보기 — 배포하지 않고 운영과 같은 빌드로 화면을 확인한다 (2026-12-01).
#
# 왜:
#   Claude 작업 브랜치(claude/*)와 main 은 Vercel 이 빌드하지 않는다(scripts/vercel-ignore-build.sh).
#   그래서 화면을 보려면 "1. 스테이징 → 2. 운영"을 눌러야 했고, 확인하려고 하루 3~12번 운영 배포가 생겼다.
#   next dev 는 운영과 다르게 동작한다(번들·이미지 최적화·캐시·LCP). next build → next start 는
#   Vercel 운영 빌드와 같은 결과물이라, 배포 전에 "운영에서 보일 모습"을 빌드비 0원으로 본다.
#
# 사용 (리포 루트 어디서든):
#   bash scripts/preview-prod.sh            # 맥에서만: http://localhost:3002
#   bash scripts/preview-prod.sh --phone    # 같은 와이파이의 폰에서도: http://<맥 IP>:3002
#
# 알아 둘 것:
#   - 포트 3002 를 쓴다. 평소 dev 서버(3000·3001)는 그대로 켜 둬도 된다
#     (Next 16 은 dev 결과물을 .next/dev 에 따로 둬서 build 와 안 부딪힌다).
#   - DB 는 apps/page0127/.env.local 의 값(보통 로컬 Supabase)을 쓴다. 운영 데이터와 다르다.
#   - --phone 은 Supabase 주소를 맥 IP 로 바꿔 빌드한다. 로컬 Supabase 가 그 IP 로 안 열리면
#     폰에서 데이터가 비어 보일 수 있다. 로그인은 콜백 주소(127.0.0.1)가 달라 폰에서 안 될 수 있다
#     → 로그인 뒤 화면은 「테스트 계정으로 로그인」(로컬 전용) 버튼으로 본다.
#   - 폰에서는 http 라 공유 시트·사진첩 저장(navigator.share)은 확인할 수 없다(https 전용).
#     그런 PR 은 커밋 메시지에 [preview] 를 넣어 Vercel 미리보기 링크로 본다.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$ROOT/apps/page0127"
PORT=3002

PHONE=0
[[ "${1:-}" == "--phone" ]] && PHONE=1

if [[ $PHONE -eq 1 ]]; then
  IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  if [[ -z "$IP" ]]; then
    echo "✗ 맥의 와이파이 IP 를 못 찾았다 — 와이파이 연결을 확인한다" >&2
    exit 1
  fi
  # NEXT_PUBLIC_* 는 빌드 때 번들에 박히므로 build·start 둘 다에 같은 값을 준다.
  ENV_URL="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' "$APP/.env.local" 2>/dev/null | cut -d= -f2- || true)"
  if [[ "$ENV_URL" == *127.0.0.1* || "$ENV_URL" == *localhost* ]]; then
    export NEXT_PUBLIC_SUPABASE_URL="${ENV_URL/127.0.0.1/$IP}"
    export NEXT_PUBLIC_SUPABASE_URL="${NEXT_PUBLIC_SUPABASE_URL/localhost/$IP}"
    echo "• Supabase 주소를 폰에서 닿는 $NEXT_PUBLIC_SUPABASE_URL 로 바꿔 빌드한다"

    # 로컬 Supabase(Docker)는 127.0.0.1 로만 열려 있어서 맥 IP 로 오면 거절한다(ECONNREFUSED).
    # (2026-12-01 첫 실행: 폰 화면 데이터가 비고 테스트 로그인도 실패)
    # 맥 IP 의 같은 포트에서 받아 127.0.0.1 로 넘겨 주는 작은 중계기를 띄운다. 미리보기를 끄면 같이 꺼진다.
    SB_PORT="$(echo "$ENV_URL" | sed -E 's#.*:([0-9]+).*#\1#')"
    if ! curl -s -m 2 -o /dev/null "http://$IP:$SB_PORT/auth/v1/health"; then
      node -e "
        const net = require('net');
        const [host, port] = [process.argv[1], Number(process.argv[2])];
        net.createServer((client) => {
          const upstream = net.connect(port, '127.0.0.1');
          client.pipe(upstream).pipe(client);
          upstream.on('error', () => client.destroy());
          client.on('error', () => upstream.destroy());
        }).listen(port, host);
      " "$IP" "$SB_PORT" &
      RELAY_PID=$!
      trap 'kill $RELAY_PID 2>/dev/null' EXIT
      sleep 1
      if curl -s -m 2 -o /dev/null "http://$IP:$SB_PORT/auth/v1/health"; then
        echo "• 로컬 Supabase 를 $IP:$SB_PORT 로도 열었다 (폰·서버가 여기로 닿는다)"
      else
        echo "✗ $IP:$SB_PORT 로 Supabase 에 닿지 않는다 — supabase start 가 켜져 있는지 확인한다" >&2
      fi
    fi
  fi
fi

# 로컬 전용 테스트 로그인 스위치 — 이 스크립트로 띄울 때만 켠다(.env 파일에는 두지 않는다).
# 폰은 소셜 로그인 콜백(127.0.0.1)에 닿지 못해서, 로그인 화면에 「테스트 계정으로 로그인」 버튼을 띄운다.
# 로그인할 계정은 apps/page0127/.env.local 의 LOCAL_TEST_LOGIN_EMAIL (로컬 DB에 있는 내 계정 이메일).
# 클라우드 DB·Vercel 에서는 코드가 스스로 꺼진다 → src/shared/lib/auth/localTestLogin.ts
export LOCAL_TEST_LOGIN=1
if ! grep -qE '^LOCAL_TEST_LOGIN_EMAIL=.+' "$APP/.env.local" 2>/dev/null; then
  echo "• 테스트 로그인을 쓰려면 apps/page0127/.env.local 에 LOCAL_TEST_LOGIN_EMAIL=내이메일 한 줄을 넣는다"
fi

# 로컬 Supabase 가 꺼져 있으면 빌드·화면이 전부 빈 데이터로 만들어진다(2026-12-01: Docker 꺼짐).
# 빌드 5분을 버리기 전에 먼저 멈춘다.
LOCAL_SB_URL="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' "$APP/.env.local" 2>/dev/null | cut -d= -f2- || true)"
if [[ "$LOCAL_SB_URL" == *127.0.0.1* || "$LOCAL_SB_URL" == *localhost* ]]; then
  if ! curl -s -m 3 -o /dev/null "$LOCAL_SB_URL/auth/v1/health"; then
    echo "✗ 로컬 Supabase($LOCAL_SB_URL)가 꺼져 있다. 먼저 켠다:" >&2
    echo "   1) Docker Desktop 실행 (open -a Docker)" >&2
    echo "   2) cd $ROOT && set -a && source supabase/.env.local && set +a && supabase start" >&2
    exit 1
  fi
fi

cd "$ROOT"
echo "▶ 지금 브랜치: $(git rev-parse --abbrev-ref HEAD) ($(git rev-parse --short HEAD))"
# 브랜치를 바꾸면 package-lock.json 이 달라져 새 라이브러리가 node_modules 에 없을 수 있다
# (2026-12-01 첫 실행: react-zoom-pan-pinch·embla-carousel-react·@anthropic-ai/sdk 를 못 찾아 빌드 실패).
# lock 파일이 마지막 설치 기록(node_modules/.package-lock.json)보다 새것이면 먼저 설치한다.
# (npm 도 같은 기준을 쓴다. checkout 으로 lock 이 바뀌면 파일 시각이 새로 찍힌다)
if [[ ! -f node_modules/.package-lock.json || package-lock.json -nt node_modules/.package-lock.json ]]; then
  echo "▶ 라이브러리 목록이 바뀌었다 — npm install 먼저 (1~2분)"
  npm install --no-audit --no-fund
fi
echo "▶ 운영과 같은 빌드 만드는 중… (3~5분)"
npm run build -w page0127

echo
echo "✓ 미리보기 주소"
echo "   맥:  http://localhost:$PORT"
[[ $PHONE -eq 1 ]] && echo "   폰:  http://$IP:$PORT   (같은 와이파이)"
echo "   끄기: Ctrl+C"
echo
cd "$APP"
npx next start --port "$PORT" --hostname 0.0.0.0
