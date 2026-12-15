set -eu

cd "$(dirname "$0")"

PORT="${PORT:-5173}" # edit this for whatever the fuck reasons you have for two vite localhosts
URL="http://localhost:$PORT"

if [ ! -d node_modules ]; then
	echo "==> Installing (pnpm install)…"
	pnpm install
fi
if [ ! -d vendor/dreamland/node_modules ]; then
	echo "==> Installing dreamland dependences…"
	pnpm run install:dreamland
fi


trap 'kill "$waiter" 2>/dev/null || true' EXIT
xdg-open $URL
echo "==> The port is ready! Link: $URL"...
echo "==> ...But may take some time to compile site."
pnpm dev
