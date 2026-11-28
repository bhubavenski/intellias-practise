# MinIO stopped publishing its images, and its repository is archived: this builds the last
# release from source. Its license is AGPL-3.0, which the app isn't bound by, since it only talks to
# MinIO over S3's HTTP API.
FROM golang:1.24-alpine AS build
ARG MINIO_RELEASE=RELEASE.2025-10-15T17-29-55Z
RUN CGO_ENABLED=0 go install -trimpath -ldflags="-s -w" github.com/minio/minio@${MINIO_RELEASE}

FROM alpine:3.22
COPY --from=build /go/bin/minio /usr/local/bin/minio
EXPOSE 9000 9001
ENTRYPOINT ["minio"]
CMD ["server", "/data", "--console-address", ":9001"]
