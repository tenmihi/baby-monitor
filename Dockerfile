FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
# NASへのコピー時に権限が600/700になっても nginx ユーザーが読めるように
RUN chmod -R a+rX /usr/share/nginx/html
