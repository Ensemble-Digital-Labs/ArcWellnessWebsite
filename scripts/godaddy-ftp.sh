#!/usr/bin/env bash
# Shared GoDaddy FTP helpers for production deploys.
# Requires: FTP_SERVER FTP_USERNAME FTP_PASSWORD FTP_SERVER_DIR
#
# Usage:
#   scripts/godaddy-ftp.sh download-deploy-info <local-path>
#   scripts/godaddy-ftp.sh upload <local-site-dir> <local-deploy-info-path>
set -euo pipefail

require_ftp_env() {
  if [ -z "${FTP_SERVER:-}" ] || [ -z "${FTP_USERNAME:-}" ] || [ -z "${FTP_PASSWORD:-}" ] || [ -z "${FTP_SERVER_DIR:-}" ]; then
    echo "One or more required FTP secrets are empty" >&2
    exit 1
  fi

  getent hosts "${FTP_SERVER}" > /dev/null || {
    echo "FTP_SERVER does not resolve via DNS. Use cbsurgery.com (not ftp.cbsurgery.com)." >&2
    exit 1
  }
}

lftp_session() {
  # cmd:fail-exit makes any failed command fail the session (and this script).
  lftp \
    -u "${FTP_USERNAME},${FTP_PASSWORD}" \
    -e "set ftp:ssl-allow no; set ftp:passive-mode true; set cmd:fail-exit true; set net:max-retries 3; $1 bye" \
    "${FTP_SERVER}"
}

cmd="${1:-}"
case "${cmd}" in
  download-deploy-info)
    dest="${2:-}"
    if [ -z "${dest}" ]; then
      echo "Usage: $0 download-deploy-info <local-path>" >&2
      exit 1
    fi
    require_ftp_env
    mkdir -p "$(dirname "${dest}")"
    # Missing file is a hard failure — publish-content needs a prior approved deploy.
    lftp_session "get ${FTP_SERVER_DIR%/}/deploy-info.json -o ${dest};"
    ;;

  upload)
    site_dir="${2:-}"
    info_path="${3:-}"
    if [ -z "${site_dir}" ] || [ -z "${info_path}" ]; then
      echo "Usage: $0 upload <local-site-dir> <local-deploy-info-path>" >&2
      exit 1
    fi
    if [ ! -d "${site_dir}" ]; then
      echo "Build output directory ${site_dir} is missing" >&2
      exit 1
    fi
    if [ ! -f "${info_path}" ]; then
      echo "deploy-info file ${info_path} is missing" >&2
      exit 1
    fi
    require_ftp_env
    # Mirror site first; keep remote deploy-info.json until the final put.
    lftp_session "mirror --reverse --delete --verbose --no-perms --exclude-glob deploy-info.json ${site_dir%/}/ ${FTP_SERVER_DIR%/}/; put -O ${FTP_SERVER_DIR%/}/ ${info_path};"
    ;;

  *)
    echo "Usage: $0 download-deploy-info <local-path> | upload <local-site-dir> <local-deploy-info-path>" >&2
    exit 1
    ;;
esac
