#!/usr/bin/env bash
# Owner-run: bring a FRESH UAT Kubernetes cluster (OVH MKS, made by infra/tofu/envs/uat) to a running UAT.
# One command per stage, or all of them. Runbook: docs/runbooks/release-1-go-live.md sections 5.2, 5.7, 6 and 7, and 14 ("whole cluster lost").
#
#   tools/release/uat-bootstrap-cluster.sh check      read-only: kubectl context, node Ready, memory, storage class, tools, state dir
#   tools/release/uat-bootstrap-cluster.sh secrets    render the Secrets from your private files and apply them (namespaces first)
#   tools/release/uat-bootstrap-cluster.sh argocd     install Argo CD (latest 3.x unless ARGOCD_VERSION is set), repo credential, root app
#   tools/release/uat-bootstrap-cluster.sh argocd-password   reset the Argo CD admin password (ARGOCD_ADMIN_PASSWORD, or a random one printed once)
#   tools/release/uat-bootstrap-cluster.sh status     read-only: nodes, Argo CD applications, the pods that are not Running
#   tools/release/uat-bootstrap-cluster.sh all        check, secrets, argocd, then wait and show status
#
# Before you run it
#   export CONFIRM_CONTEXT=$(kubectl config current-context)     # proves you mean this cluster (the same guard as apply.sh)
#   infra/ovh-vps/config.env and secrets.local.env filled in (they are .gitignored); STATE_DIR = the SAME directory as the cluster
#   this replaces ($HOME/.afrotransact-uat). A new STATE_DIR would generate NEW keys (IDENTITY_DATA_KEY, signing key): everything
#   already encrypted in the database could no longer be read. The script refuses that unless you type the confirmation.
#   Private repository: export REPO_PAT=<GitHub token, read access to the repository> (a variable NAME here; the value is never printed
#   or put on a command line, it goes to kubectl on stdin).
#
# Safety rules, all enforced here
#   * UAT only: ENV=prod is refused. PROD is a separate, reviewed run.
#   * Never prints a secret value. Asks for a typed "yes" before every stage that changes the cluster. DRY_RUN=1 prints and runs nothing.
#   * It does not touch OVH, Layerbase, Cloudflare, DNS or GitHub. Those are yours.
set -uo pipefail

ENV="${ENV:-uat}"
DRY_RUN="${DRY_RUN:-0}"
REPO_URL="${REPO_URL:-https://github.com/billionairedev24/diaspora-commerce.git}"
STATE_DIR="${STATE_DIR:-$HOME/.afrotransact-uat}"
MIN_MEM_GIB="${MIN_MEM_GIB:-13}"
WAIT_SECONDS="${WAIT_SECONDS:-1500}"

[[ "$ENV" == "uat" ]] || { echo "This script is UAT only (got ENV=$ENV). PROD is a separate, reviewed run." >&2; exit 2; }
cd "$(git rev-parse --show-toplevel)" || exit 2
FAILS=0

say()  { printf '\n== %s\n' "$*"; }
ok()   { printf 'OK    %s\n' "$*"; }
warn() { printf 'WARN  %s\n' "$*"; }
bad()  { printf 'FAIL  %s\n' "$*"; FAILS=$((FAILS+1)); }
die()  { printf 'error: %s\n' "$*" >&2; exit 1; }

confirm() { # confirm "what will happen"
  printf '\nAbout to: %s\n' "$1"
  if [[ "$DRY_RUN" == "1" ]]; then echo "(DRY_RUN=1: not running)"; return 1; fi
  read -r -p 'Type "yes" to run it: ' a
  [[ "$a" == "yes" ]]
}

need() { command -v "$1" >/dev/null 2>&1 && ok "tool: $1" || bad "missing tool: $1 ($2)"; }

require_context() {
  local ctx; ctx="$(kubectl config current-context 2>/dev/null)" || die "kubectl has no current context (set KUBECONFIG to the new cluster's file)"
  echo "kubectl context: $ctx"
  [[ "${CONFIRM_CONTEXT:-}" == "$ctx" ]] || die "export CONFIRM_CONTEXT='$ctx' to confirm this is the cluster you mean"
}

# ----------------------------------------------------------------------------------------------------------------- check
stage_check() {
  say "tools"
  need kubectl "https://kubernetes.io/docs/tasks/tools/"
  need python3 "needed by apply.sh"
  need curl "needed to read the Argo CD version"
  python3 -c "import yaml" 2>/dev/null && ok "python3 has PyYAML" || bad "python3 has no PyYAML (python3 -m venv ~/.afrotransact/venv && ~/.afrotransact/venv/bin/pip install pyyaml, then put it first in PATH)"
  [[ "${BASH_VERSINFO[0]}" -ge 4 ]] && ok "bash ${BASH_VERSION}" || warn "bash ${BASH_VERSION}: secrets.sh needs 4.4+ (brew install bash; put \$(brew --prefix)/bin first in PATH)"

  say "cluster"
  require_context
  local ready; ready="$(kubectl get nodes --no-headers 2>/dev/null | awk '$2=="Ready"' | wc -l | tr -d ' ')"
  [[ "$ready" -ge 1 ]] && ok "$ready node(s) Ready" || bad "no node is Ready (kubectl get nodes). Wait a few minutes after tofu apply; if it stays so, ask OVH"
  local ki gib; ki="$(kubectl get nodes -o jsonpath='{.items[0].status.allocatable.memory}' 2>/dev/null | sed 's/Ki$//')"
  if [[ "$ki" =~ ^[0-9]+$ ]]; then
    gib=$(( ki / 1024 / 1024 ))
    [[ "$gib" -ge "$MIN_MEM_GIB" ]] && ok "allocatable memory ${gib} GiB (>= ${MIN_MEM_GIB})" || bad "allocatable memory ${gib} GiB < ${MIN_MEM_GIB}: the plan does not fit"
  else
    warn "could not read the node's allocatable memory"
  fi
  # Capture first: with pipefail, `grep -q` closing the pipe early made a present default class look missing.
  local classes; classes="$(kubectl get storageclass 2>/dev/null || true)"
  if grep -q '(default)' <<<"$classes"; then ok "a default storage class exists"; else bad "no default storage class (kubectl get storageclass)"; fi

  say "repository settings"
  grep -Eq '^[[:space:]]*autoSync:[[:space:]]*true' infra/argocd/envs/uat/platform-values.yaml && ok "UAT auto-sync is on (infra/argocd/envs/uat/platform-values.yaml)" \
    || bad "UAT auto-sync is off in infra/argocd/envs/uat/platform-values.yaml (autoSync: true)"
  [[ -f infra/ovh-vps/config.env ]] && ok "infra/ovh-vps/config.env exists" || bad "infra/ovh-vps/config.env is missing (cp config.uat.env.example config.env, fill the names)"
  [[ -f infra/ovh-vps/secrets.local.env ]] && ok "infra/ovh-vps/secrets.local.env exists" || bad "infra/ovh-vps/secrets.local.env is missing"

  say "secret state"
  if [[ -d "$STATE_DIR" ]]; then ok "STATE_DIR exists: $STATE_DIR (the same generated keys will be reused)"
  else warn "STATE_DIR does not exist: $STATE_DIR. Running 'secrets' would create NEW keys; restore the old directory (escrow.sh restore) first unless this is a brand-new environment"; fi
  [[ -n "${REPO_PAT:-}" ]] && ok "REPO_PAT is set (value not shown)" || warn "REPO_PAT is not set: fine for a public repository, needed for a private one"

  echo
  [[ "$FAILS" -eq 0 ]] && echo "check: all required items OK" || { echo "check: $FAILS item(s) failed"; return 1; }
}

# --------------------------------------------------------------------------------------------------------------- secrets
stage_secrets() {
  require_context
  command -v kubectl >/dev/null || die "kubectl missing"
  if [[ ! -d "$STATE_DIR" ]]; then
    echo "STATE_DIR $STATE_DIR does not exist. Running now generates NEW keys (IDENTITY_DATA_KEY, signing key, client secrets)."
    echo "Data already encrypted in the database with the old keys could not be read again."
    read -r -p 'Only for a brand-new environment. Type "new keys" to continue: ' a
    [[ "$a" == "new keys" ]] || die "stopped. Restore the old STATE_DIR first (infra/ops/secrets/escrow.sh)."
  fi
  [[ -f infra/ovh-vps/config.env && -f infra/ovh-vps/secrets.local.env ]] || die "infra/ovh-vps/config.env and secrets.local.env are required"
  confirm "render the UAT Secrets into a temporary folder and apply them to context '$(kubectl config current-context)' (namespaces are created first; values are never printed)" || return 0
  local out; out="$(mktemp -d)"
  trap 'rm -rf "$out"' RETURN
  ( cd infra/ovh-vps && PROFILE=uat DB_LAYOUT=schema STATE_DIR="$STATE_DIR" SECRETS_OUT="$out" ./secrets.sh platform && \
    PROFILE=uat DB_LAYOUT=schema STATE_DIR="$STATE_DIR" SECRETS_OUT="$out" ./secrets.sh services ) || die "rendering the secrets failed (see the message above)"
  ENV=uat CONFIRM_CONTEXT="${CONFIRM_CONTEXT}" infra/ops/secrets/apply.sh --plain "$out" || die "applying the secrets failed"
  ok "secrets applied. If STATE_DIR is new, run: infra/ops/secrets/escrow.sh create   and store the result OFFLINE"
}

# ---------------------------------------------------------------------------------------------------------------- argocd
argocd_version() {
  if [[ -n "${ARGOCD_VERSION:-}" ]]; then echo "$ARGOCD_VERSION"; return; fi
  curl -fsSL https://api.github.com/repos/argoproj/argo-cd/releases/latest | python3 -c 'import sys,json;print(json.load(sys.stdin)["tag_name"])' 2>/dev/null
}

stage_argocd() {
  require_context
  local v; v="$(argocd_version)"
  [[ "$v" =~ ^v3\.[0-9]+\.[0-9]+$ ]] || die "could not work out a v3.x Argo CD version (got '${v:-nothing}'); set ARGOCD_VERSION=v3.x.y"
  confirm "install Argo CD $v in namespace argocd, add the repository credential, and apply the UAT root application (auto-sync stays ON)" || return 0
  kubectl get namespace argocd >/dev/null 2>&1 || kubectl create namespace argocd || die "cannot create namespace argocd"
  kubectl apply -n argocd --server-side --force-conflicts -f "https://raw.githubusercontent.com/argoproj/argo-cd/$v/manifests/install.yaml" || die "Argo CD install failed"
  # TLS ends at the Cloudflare tunnel, so the server speaks plain HTTP behind it (otherwise the UI route loops or fails).
  kubectl -n argocd patch configmap argocd-cmd-params-cm --type merge -p '{"data":{"server.insecure":"true"}}' >/dev/null || warn "could not set server.insecure"
  kubectl -n argocd rollout restart deploy/argocd-server >/dev/null 2>&1 || true
  kubectl -n argocd scale deploy argocd-dex-server argocd-notifications-controller --replicas=0 || warn "could not scale dex/notifications to 0"
  kubectl wait --for=condition=Established --timeout=120s crd/applications.argoproj.io || die "the Application CRD did not appear"
  for d in argocd-server argocd-repo-server argocd-redis argocd-applicationset-controller; do
    kubectl -n argocd rollout status "deploy/$d" --timeout=300s || warn "$d is not ready yet"
  done
  kubectl -n argocd rollout status statefulset/argocd-application-controller --timeout=300s || warn "argocd-application-controller is not ready yet"

  if [[ -n "${REPO_PAT:-}" ]]; then
    # A declarative repository credential: the token goes to kubectl on stdin, never onto a command line or into the output.
    printf '%s\n' "apiVersion: v1" "kind: Secret" "metadata:" "  name: repo-diaspora-commerce" "  namespace: argocd" \
      "  labels:" "    argocd.argoproj.io/secret-type: repository" "type: Opaque" "stringData:" "  type: git" "  url: ${REPO_URL}" \
      "  username: git" "  password: ${REPO_PAT}" | kubectl apply -f - >/dev/null && ok "repository credential applied" || warn "could not apply the repository credential"
  else
    warn "REPO_PAT not set: a private repository will not sync until you add the credential"
  fi

  kubectl apply -n argocd -f infra/argocd/bootstrap/root-uat.yaml || die "applying root-uat failed"
  ok "root-uat applied: Argo CD now creates the applications and (UAT auto-sync) syncs them"
  set_argocd_password
}

# Sets the Argo CD admin password from ARGOCD_ADMIN_PASSWORD, or resets it to a fresh random one that is printed once. Safe to re-run any
# time the password is lost: tools/release/uat-bootstrap-cluster.sh argocd-password
set_argocd_password() {
  local pw="${ARGOCD_ADMIN_PASSWORD:-}" generated=0 hash
  if [[ -z "$pw" ]]; then pw="$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24)"; generated=1; fi
  if command -v htpasswd >/dev/null 2>&1; then hash="$(htpasswd -nbBC 10 '' "$pw" | tr -d ':\n' | sed 's/^\$2y/$2a/')"
  elif python3 -c 'import bcrypt' >/dev/null 2>&1; then hash="$(PW="$pw" python3 -c 'import bcrypt,os;print(bcrypt.hashpw(os.environ["PW"].encode(),bcrypt.gensalt(10)).decode())')"
  else warn "need htpasswd (apache2-utils) or python3 bcrypt to set the Argo CD password; the initial secret still works: kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d"; return 0; fi
  kubectl -n argocd patch secret argocd-secret --type merge \
    -p "{\"stringData\":{\"admin.password\":\"$hash\",\"admin.passwordMtime\":\"$(date -u +%FT%TZ)\"}}" >/dev/null || { warn "could not set the Argo CD admin password"; return 0; }
  kubectl -n argocd rollout restart deploy/argocd-server >/dev/null 2>&1 || true
  if [[ $generated == 1 ]]; then ok "Argo CD admin password reset. User: admin   Password: $pw   (shown once; store it in your password manager)"; else ok "Argo CD admin password set from ARGOCD_ADMIN_PASSWORD"; fi
}

# ---------------------------------------------------------------------------------------------------------------- status
stage_status() {
  require_context
  say "nodes";                    kubectl get nodes
  say "argo cd applications";     kubectl -n argocd get applications 2>/dev/null || echo "(Argo CD is not installed yet)"
  say "pods that are not Running"; kubectl get pods -A --no-headers 2>/dev/null | awk '$4!="Running" && $4!="Completed"' || true
  say "volumes";                  kubectl get pvc -A 2>/dev/null || true
}

wait_for_apps() {
  say "waiting up to ${WAIT_SECONDS}s for the applications to sync (Ctrl-C to stop; the cluster keeps going)"
  local end=$(( $(date +%s) + WAIT_SECONDS ))
  while [[ "$(date +%s)" -lt "$end" ]]; do
    local total pending
    total="$(kubectl -n argocd get applications --no-headers 2>/dev/null | wc -l | tr -d ' ')"
    pending="$(kubectl -n argocd get applications --no-headers 2>/dev/null | awk '!($2=="Synced" && $3=="Healthy")' | wc -l | tr -d ' ')"
    printf '  %s application(s), %s not yet Synced+Healthy\n' "$total" "$pending"
    [[ "$total" -gt 0 && "$pending" -eq 0 ]] && { ok "all applications are Synced and Healthy"; return 0; }
    sleep 30
  done
  warn "not everything is Synced+Healthy yet: run 'status' and send the output to whoever is helping"
}

case "${1:-}" in
  check)   stage_check ;;
  secrets) stage_secrets ;;
  argocd)  stage_argocd ;;
  argocd-password) require_context; set_argocd_password ;;
  status)  stage_status ;;
  all)     stage_check || exit 1; stage_secrets; stage_argocd; wait_for_apps; stage_status
           echo; echo "Next: reindex search once the search pod runs (runbook section 7), then smoke: tools/release/uat-tonight.sh smoke" ;;
  *)       sed -n '2,24p' "$0"; exit 2 ;;
esac
