#!/bin/sh
# Usage: sandbox.sh WORKDIR CMD [ARGS...]. Needs bubblewrap (bwrap). Refuses to run without it.
set -eu
WD="$1"; shift
command -v bwrap >/dev/null 2>&1 || { echo "sandbox.sh: bwrap not found; install bubblewrap" >&2; exit 97; }
NET="--unshare-net"; [ "${SANDBOX_NET:-0}" = "1" ] && NET=""
exec bwrap --ro-bind / / --dev /dev --proc /proc --tmpfs /tmp --tmpfs "$HOME" --bind "$WD" "$WD" \
  --unshare-pid --unshare-ipc $NET --die-with-parent --new-session --chdir "$WD" -- "$@"
