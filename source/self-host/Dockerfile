# The Cloudflare Worker, served by workerd on a machine of our own.
# Build from the repo root: docker build -f source/self-host/Dockerfile .
FROM node:26.15.1-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS build
WORKDIR /app

COPY --link ./package.json ./package-lock.json ./
COPY --link ./workers/package.json ./workers/
RUN --mount=type=cache,target=/root/.npm npm ci

COPY --link ./wrangler.jsonc ./
COPY --link ./source ./source
COPY --link ./workers ./workers

ENV WRANGLER_SEND_METRICS=false
RUN npx wrangler deploy --dry-run --outdir /out -c wrangler.jsonc \
  && node source/self-host/build-config.ts wrangler.jsonc /out/wrangler.json \
  && cp node_modules/@cloudflare/workerd-linux-*/bin/workerd /out/workerd \
  && node -p "require('node:tls').rootCertificates.join('\n')" > /out/ca-certificates.crt

# workerd needs glibc, so not Alpine
FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979 AS runtime
WORKDIR /app

COPY --link --from=build /out/workerd /usr/local/bin/workerd
# workerd will not start without the system's trusted certificates, which the slim
# image lacks; these are the ones Node ships
COPY --link --from=build /out/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --link --from=build /out/worker.js /out/wrangler.json ./
COPY --link --chmod=755 ./source/self-host/start.sh ./

ENV PORT=80
VOLUME /data

# bash can ask over TCP itself, which saves installing curl
HEALTHCHECK --interval=20s --timeout=1s --start-period=5s \
  CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/$PORT && printf 'GET / HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && head -n1 <&3 | grep -q ' 200 '"]

CMD ["./start.sh"]
