#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(id -u)" != 0 ]; then
  echo '请在服务器上用 sudo bash start.sh 启动。' >&2
  exit 1
fi
if [ ! -s bundle.mjs ]; then
  echo '请先生成并上传独立部署包。' >&2
  exit 1
fi
docker compose version >/dev/null
umask 077
install -d -m 700 /etc/prooflab
envfile=/etc/prooflab/runtime.env
if [ ! -e "$envfile" ]; then
  touch "$envfile"
fi
chmod 600 "$envfile"
if [ "${1:-}" = "--enable" ]; then
  read -rsp '输入新的模型 API 密钥，输入内容不可见。' key
  echo
  if [[ ! "$key" =~ ^[a-zA-Z0-9_-]{20,256}$ ]]; then
    echo '密钥格式有误。' >&2
    exit 1
  fi
  printf 'DEEPSEEK_API_KEY=%s\n' "$key" > "$envfile"
  unset key
elif [ "${1:-}" = "--disable" ]; then
  : > "$envfile"
elif [ "$#" -ne 0 ]; then
  echo '用法为 sudo bash start.sh [--enable|--disable]' >&2
  exit 1
fi
docker compose up -d --build --wait app
docker compose exec -T app node -e "fetch('http://127.0.0.1:8787/api/prooflab/status').then(r=>r.json()).then(x=>console.log(x.enabled?'AI 已开启':'预检通过，AI 未开启'))"
docker compose up -d web
