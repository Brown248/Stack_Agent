#!/usr/bin/env bash
# Guided procedure, built from the Stack Agent step-script template.
#
# Two parts live in this file:
#   1. A small library (everything before the `run_wizard` function). It is the
#      same in every copy of the template. Leave it as it is.
#   2. The procedure itself, inside `run_wizard`. That is the only part to write.
#
# Run it with bash (Git Bash or WSL on Windows). Ctrl-C stops it at any point;
# values already saved to the env file are offered again on the next run.

set -euo pipefail

# ---- appearance -------------------------------------------------------------

if [[ -t 1 && -z "${NO_COLOR:-}" ]]; then
  C_B=$'\033[1m' C_D=$'\033[2m' C_0=$'\033[0m'
  C_CYAN=$'\033[36m' C_OK=$'\033[32m' C_WARN=$'\033[33m'
else
  C_B='' C_D='' C_0='' C_CYAN='' C_OK='' C_WARN=''
fi

# ---- state ------------------------------------------------------------------

TOTAL_STAGES=0                 # set by the procedure, before banner
ENV_FILE="${ENV_FILE:-.env}"   # where write_env saves values
_AT_STAGE=0
_TARGET_REPO=""                # owner/name that gh writes go to, once known
SAVED_KEYS=()                  # env keys written during this run
SENT_SECRETS=()                # GitHub secrets set during this run
SENT_VARS=()                   # GitHub variables set during this run
SKIPPED=()                     # work the person has to finish themselves

# ---- screen -----------------------------------------------------------------

# Wipe the terminal between stages. Output sent to a pipe or a log is left alone.
_wipe() {
  [[ -t 1 ]] || return 0
  tput clear 2>/dev/null || printf '\033[H\033[2J\033[3J'
}

say()  { printf '    %s\n' "$*"; }                                # plain line
step() { printf '  %s->%s %s\n' "$C_CYAN" "$C_0" "$*"; }          # an action to take
note() { printf '    %s%s%s\n' "$C_D" "$*" "$C_0"; }              # aside, dimmed
warn() { printf '  %s!!%s %s\n' "$C_WARN" "$C_0" "$*"; }          # something went wrong

# banner "Title": the first screen, with the number of stages ahead.
banner() {
  _wipe
  printf '\n  %s%s%s%s\n' "$C_B" "$C_CYAN" "$1" "$C_0"
  note "$TOTAL_STAGES stage(s). You work in the browser, this script keeps the values."
  note "Stop with Ctrl-C whenever you like; a later run picks up the saved ones."
  printf '\n'
  pause "Press Enter to begin."
}

# stage "Name": a fresh screen headed with its place in the run.
stage() {
  _AT_STAGE=$((_AT_STAGE + 1))
  _wipe
  printf '\n  %s[%d of %d]%s %s%s%s\n\n' "$C_D" "$_AT_STAGE" "$TOTAL_STAGES" "$C_0" "$C_B" "$1" "$C_0"
}

# pause ["text"]: wait for Enter.
pause() {
  printf '  %s%s%s ' "$C_D" "${1:-Enter to go on.}" "$C_0"
  read -r _ || true
}

# confirm "question": yes returns 0, anything else (or no input) returns 1.
confirm() {
  local answer=""
  printf '  %s%s (y/N)%s ' "$C_WARN" "$1" "$C_0"
  read -r answer || true
  case "$answer" in y|Y|yes|YES|Yes) return 0 ;; *) return 1 ;; esac
}

# open_url URL: print the address, and open it in a browser only when a person
# is at the terminal (stdin and stdout both a TTY) and WIZARD_NO_OPEN is unset.
# Piped, logged, or test runs never launch anything.
open_url() {
  local url="$1" opener=""
  printf '  %sopen%s %s\n' "$C_OK" "$C_0" "$url"
  [[ -t 0 && -t 1 && -z "${WIZARD_NO_OPEN:-}" ]] || return 0
  case "$(uname -s 2>/dev/null)" in
    Darwin) opener="open" ;;
    MINGW*|MSYS*|CYGWIN*) opener="explorer.exe" ;;
    *)
      if grep -qi microsoft /proc/version 2>/dev/null; then
        command -v wslview >/dev/null 2>&1 && opener="wslview" || opener="explorer.exe"
      else
        opener="xdg-open"
      fi ;;
  esac
  if ! command -v "$opener" >/dev/null 2>&1 || ! "$opener" "$url" >/dev/null 2>&1; then
    # explorer.exe reports failure even when it opened the page, so this is only a hint.
    note "If no browser window appeared, copy the address above by hand."
  fi
}

# ---- values -----------------------------------------------------------------

# _saved KEY: print the value KEY already has in ENV_FILE. Fails when there is
# none, or when the stored form is one this script cannot read back safely.
_saved() {
  local key="$1" raw quote_esc="'\\''"
  [[ -f "$ENV_FILE" ]] || return 1
  raw=$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1) || return 1
  raw="${raw#"${key}="}"
  case "$raw" in
    \'*\')
      raw="${raw#\'}"; raw="${raw%\'}"
      raw="${raw//"$quote_esc"/\'}" ;;
    \"*\")
      raw="${raw#\"}"; raw="${raw%\"}"
      # backslash escapes and $ expansion mean another tool wrote it; ask again
      [[ "$raw" == *[\\\$\"]* ]] && return 1 ;;
  esac
  printf '%s' "$raw"
}

# ask KEY "Prompt": read a visible value into the shell variable KEY. A value
# saved by an earlier run is the default. No input at all (EOF) is an error.
ask() {
  local key="$1" label="$2" old reply="" hint=""
  old=$(_saved "$key" || true)
  [[ -n "$old" ]] && hint=" [Enter = keep \"$old\"]"
  if ! read -e -r -p "  $label$hint " reply && [[ -z "$reply" ]]; then
    warn "no input for $key"; return 1
  fi
  [[ -z "$reply" ]] && reply="$old"
  printf -v "$key" '%s' "$reply"
}

# ask_secret KEY "Prompt": like ask, but nothing typed is echoed, and a saved
# value is offered without being shown.
ask_secret() {
  local key="$1" label="$2" old reply="" hint=""
  old=$(_saved "$key" || true)
  [[ -n "$old" ]] && hint=" ${C_D}[Enter = keep the saved one]${C_0}"
  printf '  %s%s%s%s ' "$C_B" "$label" "$C_0" "$hint"
  if ! read -r -s reply && [[ -z "$reply" ]]; then
    printf '\n'; warn "no input for $key"; return 1
  fi
  printf '\n'
  [[ -z "$reply" ]] && reply="$old"
  printf -v "$key" '%s' "$reply"
}

# _env_file_is_safe: stop the whole run when ENV_FILE is inside a git work tree
# and git would not ignore it. A tracked file counts as not ignored. Outside a
# work tree there is no commit for a secret to end up in.
_env_file_is_safe() {
  command -v git >/dev/null 2>&1 || return 0
  local folder name
  folder=$(dirname -- "$ENV_FILE"); name=$(basename -- "$ENV_FILE")
  [[ -d "$folder" ]] || return 0
  git -C "$folder" rev-parse --is-inside-work-tree >/dev/null 2>&1 || return 0
  if git -C "$folder" check-ignore -q -- "$name"; then return 0; fi
  {
    printf '  %sStopped:%s %s is not git-ignored, so a value saved there could be committed.\n' "$C_WARN" "$C_0" "$ENV_FILE"
    printf '  List it in .gitignore. If git already tracks it, also run: git rm --cached %s\n' "$ENV_FILE"
  } >&2
  exit 1
}

# write_env KEY VALUE: save KEY='VALUE' to ENV_FILE, replacing an older line
# for the same key, and set the shell variable KEY too. A new file is created
# readable by its owner only. An existing file keeps its mode, and a symlink
# is written through rather than replaced.
write_env() {
  local key="$1" value="$2" quote_esc="'\\''" scratch
  _env_file_is_safe
  if [[ ! -e "$ENV_FILE" ]]; then ( umask 077; : > "$ENV_FILE" ); fi
  scratch=$(mktemp)
  {
    grep -v -E "^${key}=" "$ENV_FILE" || true
    printf "%s='%s'\n" "$key" "${value//\'/$quote_esc}"
  } > "$scratch"
  cat "$scratch" > "$ENV_FILE"
  rm -f "$scratch"
  printf -v "$key" '%s' "$value"
  SAVED_KEYS+=("$key")
  printf '  %ssaved%s %s in %s\n' "$C_OK" "$C_0" "$key" "$ENV_FILE"
}

# ---- GitHub -----------------------------------------------------------------

# _gh_ready: succeed when gh is installed, signed in, and the target repository
# is known. WIZARD_REPO=owner/name names it; otherwise gh is asked which
# repository this folder belongs to. Every write passes it as -R and prints it.
_gh_ready() {
  command -v gh >/dev/null 2>&1 || return 1
  gh auth status >/dev/null 2>&1 || return 1
  if [[ -z "$_TARGET_REPO" ]]; then
    if [[ -n "${WIZARD_REPO:-}" ]]; then
      _TARGET_REPO="$WIZARD_REPO"
    else
      _TARGET_REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner 2>/dev/null || true)
    fi
  fi
  [[ -n "$_TARGET_REPO" ]]
}

# set_secret NAME VALUE: store an Actions secret. The value goes through stdin,
# never on the command line. When gh cannot do it, the run goes on and the
# closing screen lists it.
set_secret() {
  local name="$1" value="$2"
  if _gh_ready && printf '%s' "$value" | gh secret set "$name" -R "$_TARGET_REPO" >/dev/null 2>&1; then
    SENT_SECRETS+=("$name")
    printf '  %ssent%s GitHub secret %s in %s\n' "$C_OK" "$C_0" "$name" "$_TARGET_REPO"
    return 0
  fi
  SKIPPED+=("GitHub secret $name: gh secret set $name -R ${_TARGET_REPO:-OWNER/REPO}")
  warn "could not set GitHub secret $name (gh missing, signed out, or no repository); listed at the end"
}

# set_var NAME VALUE: store an Actions variable, which is not secret.
set_var() {
  local name="$1" value="$2"
  if _gh_ready && gh variable set "$name" --body "$value" -R "$_TARGET_REPO" >/dev/null 2>&1; then
    SENT_VARS+=("$name")
    printf '  %ssent%s GitHub variable %s in %s\n' "$C_OK" "$C_0" "$name" "$_TARGET_REPO"
    return 0
  fi
  SKIPPED+=("GitHub variable $name: gh variable set $name -R ${_TARGET_REPO:-OWNER/REPO}")
  warn "could not set GitHub variable $name; listed at the end"
}

# finish: the last screen. What was saved, what was sent, what is left.
finish() {
  local item
  _wipe
  printf '\n  %s%sAll stages done.%s\n\n' "$C_B" "$C_OK" "$C_0"
  (( ${#SAVED_KEYS[@]} ))   && note "In $ENV_FILE: ${SAVED_KEYS[*]}"
  (( ${#SENT_SECRETS[@]} )) && note "GitHub secrets: ${SENT_SECRETS[*]}"
  (( ${#SENT_VARS[@]} ))    && note "GitHub variables: ${SENT_VARS[*]}"
  if (( ${#SKIPPED[@]} > 0 )); then
    printf '\n'; warn "still to do by hand:"
    for item in "${SKIPPED[@]}"; do note "- $item"; done
  fi
  printf '\n'
}

# ---- the procedure ----------------------------------------------------------
# Write the stages inside run_wizard, one `stage` per task, and make
# TOTAL_STAGES match. Bash reads the whole function before running any of it,
# so editing this file while it runs cannot change a run already going.
# Keep the call on the last line.

run_wizard() {

TOTAL_STAGES=2

banner "Connect the payments sandbox"

# Sample stages for a made-up sandbox. Replace them with the real procedure.
stage "Sandbox project ID"
say "The project ID is public. The app reads it locally and CI reads it as a variable."
open_url "https://sandbox.example.test/settings/project"
step "Under Settings, General, copy the value labelled Project ID."
ask SANDBOX_PROJECT_ID "Project ID:"
write_env SANDBOX_PROJECT_ID "$SANDBOX_PROJECT_ID"
set_var SANDBOX_PROJECT_ID "$SANDBOX_PROJECT_ID"

stage "Webhook signing secret"
open_url "https://sandbox.example.test/settings/webhooks"
step "Choose Add endpoint and enter http://localhost:8080/hooks."
step "Reveal the signing secret of the new endpoint and copy it."
ask_secret SANDBOX_WEBHOOK_SECRET "Signing secret:"
write_env SANDBOX_WEBHOOK_SECRET "$SANDBOX_WEBHOOK_SECRET"
if confirm "Also store it as a GitHub secret for CI?"; then
  set_secret SANDBOX_WEBHOOK_SECRET "$SANDBOX_WEBHOOK_SECRET"
fi

finish
}

run_wizard "$@"; exit
