#!/usr/bin/env bash
# Build dist/, đóng image FE và đẩy lên Harbor.
#   ./build_and_push.sh                     npm build + docker build + push, tag latest
#   ./build_and_push.sh --tag 2026.12.12    đặt tag
#   ./build_and_push.sh --skip-npm-build    dùng dist/ có sẵn
#   ./build_and_push.sh --no-push           chỉ build
# Máy không có npm thì tự build dist/ trong container Node.
# Biến môi trường: HARBOR_HOST, HARBOR_PROJECT, IMAGE_NAME, NODE_IMAGE, TAG, HARBOR_USER, HARBOR_PASS.
set -euo pipefail

HARBOR_HOST="${HARBOR_HOST:-10.0.10.10:8063}"
HARBOR_PROJECT="${HARBOR_PROJECT:-leak-detect}"
IMAGE_NAME="${IMAGE_NAME:-leakdetect-fe}"
NODE_IMAGE="${NODE_IMAGE:-node:22-slim}"   # Vite 7 cần Node >= 20.19
TAG="${TAG:-latest}"
NPM_BUILD=true
PUSH=true
BUILD_ARGS=()

die() { echo "[LỖI] $*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tag)
      [[ $# -ge 2 && -n "$2" && "$2" != --* ]] || die "--tag cần một giá trị."
      TAG="$2"; shift 2 ;;
    --skip-npm-build) NPM_BUILD=false; shift ;;
    --no-push)        PUSH=false; shift ;;
    --no-cache)       BUILD_ARGS+=(--no-cache); shift ;;
    -h|--help)        sed -n '2,9p' "$0"; exit 0 ;;
    *) die "Không hiểu tuỳ chọn: $1 (xem --help)" ;;
  esac
done

command -v docker >/dev/null || die "Không thấy docker."
cd "$(dirname "${BASH_SOURCE[0]}")"

if [[ "$NPM_BUILD" == "true" ]]; then
  if command -v npm >/dev/null; then
    npm ci && npm run build
  else
    echo "Không có npm, build dist/ trong ${NODE_IMAGE}"
    docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/app -w /app "$NODE_IMAGE" \
      sh -c "npm ci && npm run build"
  fi
fi
[[ -f dist/index.html ]] || die "Chưa có dist/index.html."

IMAGE="${HARBOR_HOST}/${HARBOR_PROJECT}/${IMAGE_NAME}:${TAG}"
echo "Image: ${IMAGE}  (push: ${PUSH})"

if [[ "$PUSH" == "true" && -n "${HARBOR_USER:-}" && -n "${HARBOR_PASS:-}" ]]; then
  echo "$HARBOR_PASS" | docker login "$HARBOR_HOST" --username "$HARBOR_USER" --password-stdin
fi

docker build "${BUILD_ARGS[@]}" -t "$IMAGE" .

if [[ "$PUSH" == "true" ]]; then
  docker push "$IMAGE" || die "Push lỗi. Đã đăng nhập chưa? docker login ${HARBOR_HOST}"
  echo "Xong: ${IMAGE}"
fi
