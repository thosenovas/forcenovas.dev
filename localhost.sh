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

(
	i=0
	up=0
	while [ "$i" -lt 180 ]; do
		if curl -sf -o /dev/null "$URL" 2>/dev/null; then
			up=1
			break
		fi
		i=$((i + 1))
		sleep 1
	done


) &
waiter=$!

trap 'kill "$waiter" 2>/dev/null || true' EXIT

echo "==> The port is ready! Link: $URL"...
echo "==> ...But may take some time to compile site."
pnpm dev
