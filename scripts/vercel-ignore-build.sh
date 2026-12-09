#!/usr/bin/env bash
# Vercel "Ignored Build Step" — apps/page0127/vercel.json 의 ignoreCommand 가 부른다.
#
# 종료 코드가 거꾸로다: exit 0 = 빌드 건너뜀, exit 1 = 빌드한다.
#
# 왜 (2026-10-24):
#   Hobby 의 Functions Storage 한도(10GB)를 넘었다. 배포마다 함수 묶음이 저장되는데,
#   모든 브랜치·모든 푸시가 배포를 만들고 있었다 — 문서만 고친 커밋, dependabot 까지.
#   앱 결과물이 바뀌지 않는 배포는 만들지 않는다.
#
# 무엇을 앱 변경으로 보나:
#   apps/page0127 · packages/* · 루트 package.json·package-lock.json·turbo.json.
#   그 안에서도 테스트·스토리·문서(md)·e2e 는 빌드 결과에 안 들어가므로 뺀다.
#
# 같은 커밋을 다시 배포하면 빌드한다 (2026-11-01):
#   대시보드·API 의 Redeploy 는 보통 환경 변수(예: HERO_AB)를 바꾼 뒤 그 값을 반영하려고 한다.
#   코드가 같아도 환경 변수는 빌드 때 함수에 묶이므로, 건너뛰면 바꾼 값이 운영에 안 들어간다.
#   이 스크립트 자체가 바뀐 커밋도 빌드한다 — 안 그러면 이 규칙을 담은 커밋이 배포되지 않는다.
#
# 모르면 빌드한다 (fail-open):
#   비교할 이전 배포가 없거나(새 브랜치의 첫 푸시) 얕은 클론이라 그 커밋이 없으면 빌드한다.
#   빌드를 하나 더 하는 것은 비용이고, 필요한 배포를 빠뜨리는 것은 장애다.
#
# 로컬 확인:
#   VERCEL_GIT_COMMIT_REF=main VERCEL_GIT_PREVIOUS_SHA=<sha> bash scripts/vercel-ignore-build.sh; echo $?

set -u

BRANCH="${VERCEL_GIT_COMMIT_REF:-}"
PREVIOUS_SHA="${VERCEL_GIT_PREVIOUS_SHA:-}"

if [[ "$BRANCH" == dependabot/* ]]; then
  echo "dependabot 브랜치 — 미리보기를 만들지 않는다 (CI 가 검증한다)"
  exit 0
fi

# staging·release 는 Vercel 이 빌드하지 않는다 (2026-12-06):
#   Pro 는 빌드 시간을 따로 받아서, 11/12~28 사용 요금의 84%가 빌드였다.
#   운영은 Actions "2. 운영 배포"가 GitHub 러너에서 빌드해 결과물만 올린다(vercel deploy --prebuilt).
#   스테이징 미리보기는 만들지 않고, 확인은 맥의 운영 모드 미리보기(scripts/preview-prod.sh, pv)로 한다.
#   [preview] 예외보다 먼저 본다 — 머지된 커밋 메시지에 [preview] 가 섞여 있어도 건너뛴다.
#   여기서 빌드하면 같은 커밋을 두 번 빌드하게 된다. 환경 변수 반영은 "2. 운영 배포"의 rebuild 로 한다.
if [[ "$BRANCH" == "staging" || "$BRANCH" == "release" ]]; then
  echo "${BRANCH} 는 GitHub Actions 에서 빌드한다 — Vercel 빌드를 건너뛴다"
  exit 0
fi

# 커밋 메시지에 [preview] 가 있으면 미리보기를 만든다 (2026-12-01):
#   평소 화면 확인은 맥의 운영 모드 미리보기(scripts/preview-prod.sh)로 빌드비 없이 한다.
#   다만 아이폰 공유 시트·사진첩 저장처럼 https 에서만 되는 기능은 맥(http)으로 못 본다.
#   그런 PR 만 커밋 메시지에 [preview] 를 넣어 진짜 https 링크를 만든다(빌드 1번 ≈ $0.07).
#   main·release 는 아래 규칙을 그대로 따른다 — 이 예외는 작업 브랜치에서만 쓴다.
if [[ "$BRANCH" != "main" && "${VERCEL_GIT_COMMIT_MESSAGE:-}" == *"[preview]"* ]]; then
  echo "커밋 메시지에 [preview] — 미리보기를 만든다"
  exit 1
fi

# Claude 작업 브랜치도 미리보기를 만들지 않는다 (2026-11-03):
#   Functions Storage 는 "보관 중인 배포 수 × 배포 하나 크기(약 90MB)"다. 10/21~11/2 13일간
#   빌드된 배포 252개 중 147개가 미리보기였고, 거의 다 claude/* PR 푸시였다.
#   이 브랜치들의 화면 확인은 캡처(로컬·운영)로 하고, 검증은 CI 가 한다.
#   미리보기가 꼭 필요한 PR 은 claude/ 가 아닌 이름의 브랜치로 올리면 된다.
if [[ "$BRANCH" == claude/* ]]; then
  echo "Claude 작업 브랜치 — 미리보기를 만들지 않는다 (Functions Storage 절약, CI 가 검증한다)"
  exit 0
fi

# 작업 브랜치(feat/·fix/ 등 어떤 이름이든)는 [preview] 가 없으면 미리보기를 만들지 않는다 (2026-12-09):
#   claude/ 만 막았더니 feat/growing-library-preview 처럼 다른 이름의 브랜치에서 푸시할 때마다
#   빌드가 돌았다. 12/7~8 이틀에 미리보기 빌드 51개(약 2분 35초씩) → Pro 크레딧을 넘겨 추가 요금.
#   화면 확인은 맥의 pv 로 하고, https 가 꼭 필요한 커밋만 [preview] 를 넣는다(위 예외가 먼저 처리한다).
#   main 은 아래 규칙(VERCEL_ENV)이 따로 다룬다.
if [[ -n "$BRANCH" && "$BRANCH" != "main" ]]; then
  echo "작업 브랜치(${BRANCH}) — [preview] 가 없으면 미리보기를 만들지 않는다"
  exit 0
fi

# main 은 "모아 두는 곳"이고 운영은 release 브랜치다 (2026-11-03):
#   PR 을 main 에 머지할 때마다 운영 배포가 하나씩 생겨 하루 10~20번 배포됐다.
#   이제 Vercel 운영 브랜치는 release 이고, main 은 쌓기만 한다. 내보낼 때는
#   Actions 의 "1. 스테이징 배포"(main → staging, 미리보기 1개) →
#   "2. 운영 배포"(staging → release, 운영 배포 1개) 를 누른다.
#   VERCEL_ENV 로 가르는 이유: Vercel 운영 브랜치를 바꾸기 전에는 main 이 아직 production 이라
#   그동안은 평소처럼 빌드해야 한다. 바꾼 뒤에야 main 이 preview 가 되고 그때부터 건너뛴다.
if [[ "$BRANCH" == "main" && "${VERCEL_ENV:-}" == "preview" ]]; then
  echo "main 은 운영 브랜치가 아니다 — 미리보기를 만들지 않는다 (내보내기 전 확인은 staging)"
  exit 0
fi

if [[ -z "$PREVIOUS_SHA" ]]; then
  echo "이전 배포가 없다 — 빌드한다"
  exit 1
fi

COMMIT_SHA="${VERCEL_GIT_COMMIT_SHA:-}"
if [[ -n "$COMMIT_SHA" && "$PREVIOUS_SHA" == "$COMMIT_SHA" ]]; then
  echo "같은 커밋(${COMMIT_SHA:0:7})을 다시 배포한다 — 환경 변수 반영을 위해 빌드한다"
  exit 1
fi

cd "$(git rev-parse --show-toplevel)" || exit 1

if ! git cat-file -e "${PREVIOUS_SHA}^{commit}" 2>/dev/null; then
  echo "이전 배포 커밋(${PREVIOUS_SHA})이 클론에 없다 — 빌드한다"
  exit 1
fi

if git diff --quiet "$PREVIOUS_SHA" HEAD -- \
  apps/page0127 \
  packages \
  package.json \
  package-lock.json \
  turbo.json \
  scripts/vercel-ignore-build.sh \
  ':(exclude)**/*.test.ts' \
  ':(exclude)**/*.test.tsx' \
  ':(exclude)**/*.stories.tsx' \
  ':(exclude)**/*.md' \
  ':(exclude)apps/page0127/e2e'; then
  echo "${PREVIOUS_SHA:0:7}..HEAD 에 앱 변경이 없다 — 빌드를 건너뛴다"
  exit 0
fi

echo "앱 변경이 있다 — 빌드한다"
exit 1
