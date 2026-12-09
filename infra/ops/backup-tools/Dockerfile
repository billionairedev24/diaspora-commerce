# Tools image of the nightly backup CronJobs (infra/k8s/platform/lean/backup): pg_dump/pg_restore/pg_dumpall (postgres:19-alpine), plus
# rclone, age and curl, installed at BUILD time so the CronJobs run as a non-root user with a read-only root filesystem and no
# capabilities (they used to run `apk add` as root at every start: Trivy KSV-0014 / KSV-0118). Built by
# .github/workflows/backup-tools-image.yml; the scripts run with SKIP_APK=1 because everything is already here.
# The client major must be >= the server's: Layerbase runs Postgres 19 (pg_dump 17 aborts with "server version mismatch").
# Newer pg_dump reads older servers, so bump this with the server, never behind it.
FROM postgres:19-alpine
# apk upgrade takes the base image's packages to their fixed releases (libxml2 HIGHs in 2.13.9-r2). gosu comes with the postgres
# image for its root entrypoint, which these jobs never use (they start as uid 70); it is an old Go build Trivy flags, so it goes.
RUN apk upgrade --no-cache \
 && apk add --no-cache rclone age curl \
 && rm -f /usr/local/bin/gosu \
 && install -d -o 70 -g 70 -m 0750 /work
# uid/gid 70 = the "postgres" user of the Alpine postgres image; HOME and the rclone cache point at the writable /tmp volume.
ENV HOME=/tmp XDG_CACHE_HOME=/tmp/.cache XDG_CONFIG_HOME=/tmp/.config RCLONE_CONFIG=/tmp/.config/rclone.conf
USER 70:70
WORKDIR /work
HEALTHCHECK NONE
ENTRYPOINT []
CMD ["rclone", "version"]
