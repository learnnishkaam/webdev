#!/usr/bin/env bash
set -euo pipefail

REPO="learnnishkaam/webdev"
APP_NAME="WebDev"
WEB_URL="https://learnnishkaam.github.io/webdev/"
RELEASES_API="https://api.github.com/repos/${REPO}/releases"

# --- Terminal styling (respects NO_COLOR and non-TTY) ---
IS_TTY=0
if [ -t 1 ] && [ "${TERM:-}" != "dumb" ]; then
  IS_TTY=1
fi

if [ "$IS_TTY" -eq 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_RESET='\033[0m'
  C_BOLD='\033[1m'
  C_DIM='\033[2m'
  C_CYAN='\033[36m'
  C_GREEN='\033[32m'
  C_YELLOW='\033[33m'
  C_RED='\033[31m'
else
  C_RESET=''
  C_BOLD=''
  C_DIM=''
  C_CYAN=''
  C_GREEN=''
  C_YELLOW=''
  C_RED=''
fi

SPINNER_PID=""
TMP_DIR=""

cleanup() {
  if [ -n "${SPINNER_PID}" ] && kill -0 "${SPINNER_PID}" 2>/dev/null; then
    kill "${SPINNER_PID}" 2>/dev/null || true
    wait "${SPINNER_PID}" 2>/dev/null || true
  fi
  if [ "$IS_TTY" -eq 1 ]; then
    printf '\033[?25h' >&2 || true
  fi
  if [ -n "${TMP_DIR}" ] && [ -d "${TMP_DIR}" ]; then
    rm -rf "${TMP_DIR}"
  fi
}
trap cleanup EXIT INT TERM

print_header() {
  printf '\n'
  printf "  ${C_BOLD}${C_CYAN}%s${C_RESET} ${C_DIM}Desktop Installer${C_RESET}\n" "$APP_NAME"
  printf "  ${C_DIM}%s${C_RESET}\n\n" "$WEB_URL"
}

step_ok() {
  printf "  ${C_GREEN}✓${C_RESET} %s\n" "$1"
}

step_warn() {
  printf "  ${C_YELLOW}⚠${C_RESET} %s\n" "$1"
}

step_fail() {
  printf "  ${C_RED}✗${C_RESET} %s\n" "$1" >&2
}

run_with_spinner() {
  local msg="$1"
  shift

  if [ "$IS_TTY" -eq 0 ]; then
    printf "  - %s\n" "$msg"
    "$@"
    return $?
  fi

  local err_file="${TMP_DIR}/step.err"
  : > "$err_file"

  printf '\033[?25l' >&2
  "$@" > /dev/null 2> "$err_file" &
  local cmd_pid=$!

  local frames='⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
  local i=0
  (
    while kill -0 "$cmd_pid" 2>/dev/null; do
      local ch="${frames:$((i % ${#frames})):1}"
      printf "\r  ${C_CYAN}%s${C_RESET} %s" "$ch" "$msg"
      i=$((i + 1))
      sleep 0.08
    done
  ) &
  SPINNER_PID=$!

  local rc=0
  wait "$cmd_pid" || rc=$?

  kill "$SPINNER_PID" 2>/dev/null || true
  wait "$SPINNER_PID" 2>/dev/null || true
  SPINNER_PID=""

  printf "\r\033[K"
  printf '\033[?25h' >&2

  if [ "$rc" -eq 0 ]; then
    step_ok "$msg"
  else
    step_fail "$msg"
    if [ -s "$err_file" ]; then
      printf '\n' >&2
      sed 's/^/    /' "$err_file" >&2
    fi
  fi
  return "$rc"
}

format_bytes() {
  local bytes="${1:-0}"
  if [ "$bytes" -ge 1048576 ]; then
    awk -v b="$bytes" 'BEGIN { printf "%.1f MB", b / 1048576 }'
  elif [ "$bytes" -ge 1024 ]; then
    awk -v b="$bytes" 'BEGIN { printf "%.0f KB", b / 1024 }'
  else
    printf "%d B" "$bytes"
  fi
}

download_with_progress() {
  local msg="$1"
  local url="$2"
  local out="$3"

  if [ "$IS_TTY" -eq 0 ]; then
    printf "  - %s\n" "$msg"
    curl -fsSL "$url" -o "$out"
    return $?
  fi

  local total=0
  total="$(curl -fsSLI "$url" 2>/dev/null | tr -d '\r' | awk 'tolower($1)=="content-length:" { v=$2 } END { print v+0 }')"

  local err_file="${TMP_DIR}/download.err"
  : > "$err_file"

  printf '\033[?25l' >&2
  curl -fsSL "$url" -o "$out" 2> "$err_file" &
  local dl_pid=$!

  local frames='⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
  local bar_width=22
  local i=0
  local start_ts
  start_ts="$(date +%s)"

  while kill -0 "$dl_pid" 2>/dev/null; do
    local ch="${frames:$((i % ${#frames})):1}"
    local cur=0
    if [ -f "$out" ]; then
      cur="$(wc -c < "$out" 2>/dev/null || echo 0)"
    fi

    local now_ts
    now_ts="$(date +%s)"
    local elapsed=$((now_ts - start_ts))
    if [ "$elapsed" -lt 1 ]; then elapsed=1; fi
    local speed=$((cur / elapsed))
    local speed_str
    speed_str="$(format_bytes "$speed")/s"

    if [ "$total" -gt 0 ]; then
      local pct=$((cur * 100 / total))
      if [ "$pct" -gt 100 ]; then pct=100; fi
      local filled=$((pct * bar_width / 100))
      local empty=$((bar_width - filled))
      local bar_fill=""
      local bar_empty=""
      if [ "$filled" -gt 0 ]; then
        bar_fill="$(printf '%*s' "$filled" '' | tr ' ' '#')"
      fi
      if [ "$empty" -gt 0 ]; then
        bar_empty="$(printf '%*s' "$empty" '' | tr ' ' '-')"
      fi
      printf "\r\033[K  ${C_CYAN}%s${C_RESET} %s  ${C_CYAN}[%s%s]${C_RESET} %3d%%  ${C_DIM}%s${C_RESET}" \
        "$ch" "$msg" "$bar_fill" "$bar_empty" "$pct" "$speed_str"
    else
      local cur_str
      cur_str="$(format_bytes "$cur")"
      printf "\r\033[K  ${C_CYAN}%s${C_RESET} %s  ${C_DIM}%s  %s${C_RESET}" \
        "$ch" "$msg" "$cur_str" "$speed_str"
    fi

    i=$((i + 1))
    sleep 0.1
  done

  local rc=0
  wait "$dl_pid" || rc=$?
  printf "\r\033[K"
  printf '\033[?25h' >&2

  if [ "$rc" -eq 0 ]; then
    step_ok "$msg"
  else
    step_fail "$msg"
    if [ -s "$err_file" ]; then
      printf '\n' >&2
      sed 's/^/    /' "$err_file" >&2
    fi
  fi
  return "$rc"
}

detect_platform() {
  # Termux / Android check
  if [ -n "${TERMUX_VERSION:-}" ] || [[ "${PREFIX:-}" == *"com.termux"* ]] || [ "$(uname -o 2>/dev/null || true)" = "Android" ]; then
    echo "termux"
    return
  fi

  local sys
  sys="$(uname -s 2>/dev/null || echo unknown)"
  case "$sys" in
    Linux)
      if grep -qiE '(microsoft|wsl)' /proc/version 2>/dev/null; then
        echo "windows"
      else
        echo "linux"
      fi
      ;;
    MINGW*|MSYS*|CYGWIN*)
      echo "windows"
      ;;
    Darwin)
      echo "macos"
      ;;
    *)
      echo "unsupported"
      ;;
  esac
}

unsupported_exit() {
  local platform="$1"
  printf '\n'
  step_warn "Unsupported environment: ${platform}"
  printf '\n'
  printf "  %s desktop builds are currently available for:\n" "$APP_NAME"
  printf "    ${C_CYAN}•${C_RESET} Linux (x86_64 AppImage)\n"
  printf "    ${C_CYAN}•${C_RESET} Windows (x86_64 NSIS installer)\n\n"
  printf "  You can use %s directly in your browser at:\n" "$APP_NAME"
  printf "    ${C_BOLD}%s${C_RESET}\n\n" "$WEB_URL"
  exit 0
}

extract_asset_url() {
  local json="$1"
  local ext_pattern="$2"

  printf '%s' "$json" \
    | grep -oE '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]+"' \
    | sed -E 's/.*"([^"]+)"$/\1/' \
    | grep -E "${ext_pattern}$" \
    | head -n 1 || true
}

extract_tag_name() {
  local json="$1"
  printf '%s' "$json" \
    | grep -oE '"tag_name"[[:space:]]*:[[:space:]]*"[^"]+"' \
    | head -n 1 \
    | sed -E 's/.*"([^"]+)"$/\1/' || true
}

fetch_asset_url() {
  local ext_pattern="$1"
  local stable_json=""
  local any_json=""
  local stable_url=""
  local any_url=""
  local stable_tag=""
  local any_tag=""

  stable_json="$(curl -fsSL "${RELEASES_API}/latest" 2>/dev/null || true)"
  any_json="$(curl -fsSL "${RELEASES_API}?per_page=10" 2>/dev/null || true)"

  if [ -n "$stable_json" ]; then
    stable_url="$(extract_asset_url "$stable_json" "$ext_pattern")"
    stable_tag="$(extract_tag_name "$stable_json")"
  fi

  if [ -n "$any_json" ]; then
    any_url="$(extract_asset_url "$any_json" "$ext_pattern")"
    any_tag="$(extract_tag_name "$any_json")"
  fi

  if [ -z "$stable_url" ] && [ -z "$any_url" ]; then
    return 0
  fi

  local choice="${WEBDEV_CHANNEL:-}"

  if [ -n "$stable_url" ] && [ -n "$any_url" ] && [ "$stable_url" != "$any_url" ]; then
    if [ -z "$choice" ]; then
      printf '\n' >&2
      printf "  ${C_BOLD}Available releases:${C_RESET}\n" >&2
      printf "    ${C_CYAN}[1]${C_RESET} Latest stable (${stable_tag:-stable})\n" >&2
      printf "    ${C_CYAN}[2]${C_RESET} Any latest (${any_tag:-latest}, includes beta)\n" >&2

      if [ -r /dev/tty ]; then
        printf "  Select release [1]: " >&2
        read -r choice < /dev/tty || choice="1"
      else
        choice="1"
      fi
    fi

    case "$choice" in
      2|latest|beta)
        step_ok "Selected release: ${any_tag:-latest}" >&2
        printf '%s' "$any_url"
        return 0
        ;;
      *)
        step_ok "Selected release: ${stable_tag:-stable}" >&2
        printf '%s' "$stable_url"
        return 0
        ;;
    esac
  fi

  if [ -n "$stable_url" ]; then
    step_ok "Found stable release: ${stable_tag:-latest}" >&2
    printf '%s' "$stable_url"
    return 0
  fi

  # Only prerelease/beta exists so far
  if [ -z "$choice" ] && [ -r /dev/tty ]; then
    printf '\n' >&2
    step_warn "No stable release published yet. Latest available: ${any_tag:-beta}" >&2
    printf "  Install ${any_tag:-latest} anyway? [Y/n]: " >&2
    read -r choice < /dev/tty || choice="y"
    case "$choice" in
      n|N|no|NO)
        step_warn "Installation cancelled." >&2
        exit 0
        ;;
    esac
  else
    step_warn "No stable release yet; using latest available (${any_tag:-beta})" >&2
  fi

  printf '%s' "$any_url"
}

install_linux() {
  local arch
  arch="$(uname -m)"
  if [ "$arch" != "x86_64" ] && [ "$arch" != "amd64" ]; then
    unsupported_exit "Linux (${arch})"
  fi

  local app_dir="${HOME}/.local/share/webdev"
  local bin_dir="${HOME}/.local/bin"
  local desktop_dir="${HOME}/.local/share/applications"
  local icon_dir="${HOME}/.local/share/icons/hicolor/scalable/apps"
  local appimage_path="${app_dir}/WebDev.AppImage"
  local icon_path="${icon_dir}/webdev.svg"
  local desktop_path="${desktop_dir}/webdev.desktop"

  local download_url=""
  download_url="$(fetch_asset_url '\.AppImage')"
  if [ -z "$download_url" ]; then
    step_fail "No Linux AppImage release found on GitHub."
    exit 1
  fi

  mkdir -p "$app_dir" "$bin_dir" "$desktop_dir" "$icon_dir"

  download_with_progress "Downloading WebDev AppImage" \
    "$download_url" "${TMP_DIR}/WebDev.AppImage"

  mv "${TMP_DIR}/WebDev.AppImage" "$appimage_path"
  chmod +x "$appimage_path"

  run_with_spinner "Installing application icon" \
    curl -fsSL "https://raw.githubusercontent.com/${REPO}/main/public/logo.svg" -o "$icon_path"

  ln -sf "$appimage_path" "${bin_dir}/webdev"

  cat > "$desktop_path" <<EOF
[Desktop Entry]
Name=WebDev
Comment=Offline-first web and desktop development learning platform
Exec=${appimage_path} %U
Icon=webdev
Terminal=false
Type=Application
Categories=Development;Education;
StartupWMClass=WebDev
EOF
  chmod +x "$desktop_path"

  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$desktop_dir" >/dev/null 2>&1 || true
  fi
  step_ok "Created desktop launcher (${desktop_path})"

  printf '\n'
  printf "  ${C_GREEN}${C_BOLD}Installed!${C_RESET} Launch ${C_BOLD}WebDev${C_RESET} from your app menu or run ${C_CYAN}%s${C_RESET}\n\n" "${bin_dir}/webdev"
}

install_windows() {
  local download_url=""
  download_url="$(fetch_asset_url '-setup\.exe')"
  if [ -z "$download_url" ]; then
    step_fail "No Windows installer (.exe) release found on GitHub."
    exit 1
  fi

  local exe_path="${TMP_DIR}/WebDev-setup.exe"
  download_with_progress "Downloading WebDev Windows installer" \
    "$download_url" "$exe_path"

  local win_exe_path="$exe_path"
  if command -v cygpath >/dev/null 2>&1; then
    win_exe_path="$(cygpath -w "$exe_path")"
  elif command -v wslpath >/dev/null 2>&1; then
    win_exe_path="$(wslpath -w "$exe_path")"
  fi

  step_ok "Launching installer (creates Start Menu & Desktop shortcuts)"
  if command -v cmd.exe >/dev/null 2>&1; then
    cmd.exe /c start "" "$win_exe_path" >/dev/null 2>&1 || "$exe_path"
  else
    "$exe_path"
  fi

  printf '\n'
  printf "  ${C_GREEN}${C_BOLD}Ready!${C_RESET} Follow the setup window to finish installing ${C_BOLD}WebDev${C_RESET}.\n\n"
}

main() {
  print_header

  if ! command -v curl >/dev/null 2>&1; then
    step_fail "curl is required to download WebDev."
    exit 1
  fi

  TMP_DIR="$(mktemp -d)"

  local platform
  platform="$(detect_platform)"

  case "$platform" in
    linux)
      install_linux
      ;;
    windows)
      install_windows
      ;;
    termux)
      unsupported_exit "Termux / Android"
      ;;
    macos)
      unsupported_exit "macOS"
      ;;
    *)
      unsupported_exit "$(uname -s 2>/dev/null || echo unknown)"
      ;;
  esac
}

main "$@"
