FROM node:22-alpine AS build

WORKDIR /src
ENV CYPRESS_INSTALL_BINARY=0

COPY package.json package-lock.json ./
COPY app/shared/package.json app/shared/package-lock.json ./app/shared/
COPY app/api/package.json app/api/package-lock.json ./app/api/
COPY app/web/package.json app/web/package-lock.json ./app/web/
COPY submodules/ ./submodules/

RUN npm ci --ignore-scripts --no-audit --no-fund \
    && cd app/shared && npm ci --no-audit --no-fund && cd .. \
    && cd api && npm ci --no-audit --no-fund && cd .. \
    && cd web && npm ci --no-audit --no-fund && cd ../..

COPY app/ ./app/

RUN npm run build:prod
RUN rm -f /src/app/api/.env*

RUN cd app/api && npm ci --omit=dev --no-audit --no-fund

WORKDIR /src/app/api
RUN node scripts/check-externals.cjs build/index.js
RUN node --check build/index.js

FROM nginx:1.30-alpine AS serve

RUN apk update && apk upgrade --no-cache \
    && apk add --no-cache tini python3 py3-pip \
    && python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir supervisor \
    && ln -s /opt/venv/bin/supervisord /usr/local/bin/supervisord \
    && ln -s /opt/venv/bin/supervisorctl /usr/local/bin/supervisorctl \
    && apk del py3-pip

COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build /src/app/api/build /usr/src/api
COPY --from=build /src/app/api/node_modules /usr/src/api/node_modules
COPY --from=build /src/app/web/build /usr/share/nginx/html

WORKDIR /usr/src/api

COPY app/api/package.json ./
COPY app/shared/package.json /usr/src/shared/package.json
COPY submodules/server-name-gen /usr/submodules/server-name-gen

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY supervisord.conf /etc/supervisor/conf.d/supervisord.conf

EXPOSE 80

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]