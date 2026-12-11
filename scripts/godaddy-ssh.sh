#!/usr/bin/env bash
# Shared GoDaddy SSH helpers for production deploys (rsync/scp).
# Requires: SSH_HOST SSH_USER SSH_KEY SSH_KNOWN_HOSTS REMOTE_DOCROOT
#
# Usage:
#   scripts/godaddy-ssh.sh download-deploy-info <local-path>
#   scripts/godaddy-ssh.sh upload <local-site-dir> <local-deploy-info-path>
set -euo pipefail

SSH_IDENTITY="${RUNNER_TEMP:-/tmp}/godaddy-deploy-key"
SSH_KNOWN_HOSTS_FILE="${RUNNER_TEMP:-/tmp}/godaddy-known_hosts"
SSH_OPTS=(
  -i "${SSH_IDENTITY}"
  -o IdentitiesOnly=yes
  -o UserKnownHostsFile="${SSH_KNOWN_HOSTS_FILE}"
  -o StrictHostKeyChecking=yes
)

require_ssh_env() {
  if [ -z "${SSH_HOST:-}" ] || [ -z "${SSH_USER:-}" ] || [ -z "${SSH_KEY:-}" ] || [ -z "${SSH_KNOWN_HOSTS:-}" ] || [ -z "${REMOTE_DOCROOT:-}" ]; then
    echo "One or more required SSH secrets are empty (SSH_HOST SSH_USER SSH_KEY SSH_KNOWN_HOSTS REMOTE_DOCROOT)" >&2
    exit 1
  fi

  getent hosts "${SSH_HOST}" > /dev/null || {
    echo "SSH_HOST does not resolve via DNS. Use the full cPanel hostname (e.g. p3plzcpnl….prod.phx3.secureserver.net)." >&2
    exit 1
  }
}

install_ssh_key() {
  require_ssh_env
  mkdir -p "$(dirname "${SSH_IDENTITY}")" "$(dirname "${SSH_KNOWN_HOSTS_FILE}")"
  printf '%s\n' "${SSH_KEY}" > "${SSH_IDENTITY}"
  chmod 600 "${SSH_IDENTITY}"
  printf '%s\n' "${SSH_KNOWN_HOSTS}" > "${SSH_KNOWN_HOSTS_FILE}"
  chmod 600 "${SSH_KNOWN_HOSTS_FILE}"
}

remote_target() {
  echo "${SSH_USER}@${SSH_HOST}"
}

docroot() {
  # Normalize trailing slash for rsync/scp paths.
  echo "${REMOTE_DOCROOT%/}"
}

ssh_rsh() {
  # Shared transport string for rsync -e (same opts as SSH_OPTS).
  echo "ssh -i ${SSH_IDENTITY} -o IdentitiesOnly=yes -o UserKnownHostsFile=${SSH_KNOWN_HOSTS_FILE} -o StrictHostKeyChecking=yes"
}

cmd="${1:-}"
case "${cmd}" in
  download-deploy-info)
    dest="${2:-}"
    if [ -z "${dest}" ]; then
      echo "Usage: $0 download-deploy-info <local-path>" >&2
      exit 1
    fi
    install_ssh_key
    mkdir -p "$(dirname "${dest}")"
    # Missing file is a hard failure — publish-content needs a prior approved deploy.
    scp "${SSH_OPTS[@]}" "$(remote_target):$(docroot)/deploy-info.json" "${dest}"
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
    install_ssh_key
    # Mirror site first; keep remote deploy-info.json until the final scp.
    rsync -a --delete --verbose \
      -e "$(ssh_rsh)" \
      --exclude deploy-info.json \
      "${site_dir%/}/" \
      "$(remote_target):$(docroot)/"
    scp "${SSH_OPTS[@]}" "${info_path}" "$(remote_target):$(docroot)/deploy-info.json"
    ;;

  *)
    echo "Usage: $0 download-deploy-info <local-path> | upload <local-site-dir> <local-deploy-info-path>" >&2
    exit 1
    ;;
esac
