# nginx phục vụ dist/ (đã npm run build) và chuyển tiếp API tới BE.
FROM nginx:1-alpine

# envsubst để điền API_URL, EKMAP_API_KEY vào cấu hình lúc chạy.
RUN apk add --no-cache gettext ca-certificates && update-ca-certificates

COPY ./dist/ /usr/share/nginx/html
COPY ./nginx-main.conf /etc/nginx/nginx.conf
COPY ./nginx.conf /etc/nginx/conf.d/default.conf.template
COPY ./docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

EXPOSE 80
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
