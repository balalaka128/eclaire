#!/usr/bin/env bash
# Usage: bash deploy.sh [--dry-run] [--preview] [dist-directory]
# Uploads dist, api, server, package.json and vercel.json; Vercel builds Node functions.
# Requires Bash, Node.js, curl and sed. Never run with curl tracing enabled.
set +x
set +v
set -euo pipefail
umask 077

die() { printf '%s\n' "$*" >&2; exit 1; }
dry_run=false
deploy_target=production
requested_dist=''
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) dry_run=true ;;
    --preview) deploy_target=preview ;;
    --*) die "Неизвестный параметр: $1" ;;
    *) [[ -z $requested_dist ]] || die 'Можно указать только одну папку dist.'; requested_dist=$1 ;;
  esac
  shift
done
project_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
[[ -n $requested_dist ]] || requested_dist="$project_root/dist"
[[ -d $requested_dist ]] || die 'Использование: bash deploy.sh [--dry-run] [--preview] [папка_dist]'
set -- "$requested_dist"
[[ -d $project_root/api && -d $project_root/server && -f $project_root/vercel.json ]] || die 'Нужны api/, server/ и vercel.json рядом со скриптом.'
command -v node >/dev/null || die 'Нужен Node.js.'
dist=$(cd -- "$1" && pwd -P)
work=$(mktemp -d /tmp/eclaire-deploy.XXXXXXXX)
cleanup() {
  # Only generated files in our private temporary directory.
  find "$work" -maxdepth 1 -type f -delete
  rmdir "$work"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

cat > "$work/helper.cjs" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [action, dir, out, project, target] = process.argv.slice(2);
try {
  if (action === 'build') {
    const entries = [];
    const append = (file, data) => {
      const sha = crypto.createHash('sha1').update(data).digest('hex');
      fs.writeFileSync(path.join(out, `blob-${entries.length}`), data);
      entries.push({ file, sha, size: data.length });
    };
    const walk = (root, prefix, relative = '') => {
      for (const name of fs.readdirSync(path.join(root, relative)).sort()) {
        if (name.startsWith('.')) continue;
        const file = relative ? `${relative}/${name}` : name;
        const source = path.join(root, file);
        const stat = fs.lstatSync(source);
        if (stat.isDirectory()) walk(root, prefix, file);
        else if (stat.isFile()) append(`${prefix}/${file}`, fs.readFileSync(source));
        else throw new Error(`Не поддерживается ссылка или специальный файл: ${JSON.stringify(file)}`);
      }
    };
    walk(dir, 'dist');
    if (!entries.length) throw new Error('Папка dist пуста.');
    walk(path.join(project, 'api'), 'api');
    walk(path.join(project, 'server'), 'server');
    append('vercel.json', fs.readFileSync(path.join(project, 'vercel.json')));
    // Only the dependency-free function runtime is deployed; frontend is already built.
    append('package.json', Buffer.from(JSON.stringify({name:'eclaire-nasha-versiya',private:true,type:'module'})));
    if (!entries.length) throw new Error('Папка dist пуста.');
    const base = { name: 'eclaire-nasha-versiya', ...(target==='preview'?{}:{target:'production'}), projectSettings: { framework: null, buildCommand: '', installCommand: '', outputDirectory: 'dist' } };
    // Exact inline JSON size without allocating base64 for the entire folder.
    const inlineBytes = Buffer.byteLength(JSON.stringify({ ...base, files: [] })) +
      entries.reduce((sum, e) => sum + Buffer.byteLength(JSON.stringify({file: e.file, data: '', encoding: 'base64'})) + 4 * Math.ceil(e.size / 3), 0) + entries.length - 1;
    const mode = inlineBytes > 8000000 ? 'sha' : 'inline';
    const files = mode === 'sha' ? entries : entries.map((e, i) => ({
      file: e.file, data: fs.readFileSync(path.join(out, `blob-${i}`)).toString('base64'), encoding: 'base64'
    }));
    const body = JSON.stringify({ ...base, files });
    fs.writeFileSync(path.join(out, 'body.json'), body);
    fs.writeFileSync(path.join(out, 'mode'), mode);
    fs.writeFileSync(path.join(out, 'uploads'), entries.map((e, i) => `${i}\t${e.sha}\t${e.size}\n`).join(''));
    for (const e of entries) console.log(`${e.size}\t${JSON.stringify(e.file)}`);
    console.log(`Цель: ${target==='preview'?'preview; target не отправляется':'production'}`);
    console.log(`Файлов: ${entries.length}; байт файлов: ${entries.reduce((s, e) => s + e.size, 0)}`);
    console.log(`Режим: ${mode}; размер JSON: ${Buffer.byteLength(body)} байт; inline JSON: ${inlineBytes} байт`);
  } else {
    const response = JSON.parse(fs.readFileSync(dir, 'utf8'));
    let value;
    if (action === 'id') {
      value = response.id || response.uid;
      if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('В ответе нет корректного id деплоя.');
    } else if (action === 'state') {
      value = response.readyState;
      if (!['QUEUED', 'INITIALIZING', 'BUILDING', 'READY', 'ERROR', 'CANCELED'].includes(value)) throw new Error('Неизвестное состояние деплоя.');
    } else if (action === 'url') {
      const aliases = Array.isArray(response.alias) ? response.alias : [response.alias];
      value = out==='preview' ? response.url : aliases.find(a => typeof a === 'string' && a.length) || response.url;
      if (typeof value !== 'string' || !/^[a-zA-Z0-9.-]+(?::[0-9]+)?$/.test(value)) throw new Error('В ответе нет корректного адреса деплоя.');
      value = `https://${value}`;
    } else throw new Error('Неизвестная операция.');
    console.log(value);
  }
} catch (error) {
  // Never echo API bodies or headers, even on failures.
  console.error(action === 'build' ? error.message : 'Некорректный ответ Vercel API.');
  process.exit(1);
}
NODE

node "$work/helper.cjs" build "$dist" "$work" "$project_root" "$deploy_target" >&2
if "$dry_run"; then
  printf '%s\n' 'Сухой прогон: токен не читался, запросы не отправлялись.'
  exit 0
fi

command -v curl >/dev/null || die 'Нужен curl.'
[[ -r ~/.config/vercel/api_key && -s ~/.config/vercel/api_key ]] || die 'Нет доступного файла ~/.config/vercel/api_key.'

request() {
  local method=$1 endpoint=$2 response=$3 timeout=$4 status
  shift 4
  # -q must be first: ignore ~/.curlrc (verbose/trace could expose headers).
  # Token travels only through the process-substitution pipe, never a variable.
  if ! status=$(curl -q --silent --show-error --proto '=https' \
    --connect-timeout 10 --max-time "$timeout" \
    -H @<(sed 's/^/Authorization: Bearer /' ~/.config/vercel/api_key) \
    --request "$method" --output "$response" --write-out '%{http_code}' \
    "$@" "https://api.vercel.com$endpoint"); then
    die "Ошибка соединения с Vercel ($method $endpoint)."
  fi
  [[ $status == 2[0-9][0-9] ]] || die "Vercel: HTTP $status ($method $endpoint)."
}

if [[ $(< "$work/mode") == sha ]]; then
  while IFS=$'\t' read -r index digest size; do
    request POST /v2/files "$work/upload-response" 180 \
      -H 'Content-Type: application/octet-stream' \
      -H "x-vercel-digest: $digest" -H "x-vercel-size: $size" \
      --data-binary "@$work/blob-$index"
  done < "$work/uploads"
fi

request POST /v13/deployments "$work/deployment.json" 180 \
  -H 'Content-Type: application/json' --data "@$work/body.json"
deployment_id=$(node "$work/helper.cjs" id "$work/deployment.json")
deadline=$((SECONDS + 180))
while :; do
  state=$(node "$work/helper.cjs" state "$work/deployment.json")
  case "$state" in
    READY) break ;;
    ERROR|CANCELED) die "Деплой $deployment_id завершился со статусом $state." ;;
  esac
  remaining=$((deadline - SECONDS))
  ((remaining > 0)) || die "Деплой $deployment_id: ожидание превысило 3 минуты."
  delay=3
  ((remaining >= delay)) || delay=$remaining
  sleep "$delay"
  remaining=$((deadline - SECONDS))
  ((remaining > 0)) || die "Деплой $deployment_id: ожидание превысило 3 минуты."
  request GET "/v13/deployments/$deployment_id" "$work/deployment.json" "$remaining"
done

address=$(node "$work/helper.cjs" url "$work/deployment.json" "$deploy_target")
if [[ -n ${ECLAIRE_DEPLOY_RECEIPT:-} ]]; then
  node - "$ECLAIRE_DEPLOY_RECEIPT" "$deployment_id" "$address" "$deploy_target" <<'NODE'
const fs = require('node:fs');
const [file, id, url, target] = process.argv.slice(2);
fs.writeFileSync(file, JSON.stringify({id, url, target}, null, 2) + '\n', {mode:0o600});
NODE
fi
printf '%s\n' "$address"
