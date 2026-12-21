#!/bin/sh
set -e

# API_URL: địa chỉ BE, chỉ scheme://host[:port], không kèm đường dẫn. Ví dụ http://leakdetect-backend-service:8000
if [ -z "$API_URL" ]; then
  echo "LỖI: chưa đặt API_URL"
  exit 1
fi
API_URL="${API_URL%/}"
if printf '%s' "$API_URL" | grep -Eq '^[a-zA-Z][a-zA-Z0-9+.-]*://[^/]+/'; then
  echo "LỖI: API_URL không được kèm đường dẫn: $API_URL"
  exit 1
fi
export API_URL

# Thiếu khoá eKMap thì app vẫn chạy, chỉ bản đồ không có ảnh nền.
if [ -z "$EKMAP_API_KEY" ]; then
  echo "CẢNH BÁO: chưa đặt EKMAP_API_KEY, bản đồ sẽ không có ảnh nền."
fi
export EKMAP_API_KEY

# Chỉ thay hai biến này, giữ nguyên biến của nginx ($uri, $host...).
envsubst '$API_URL $EKMAP_API_KEY' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf

nginx -t
exec "$@"
