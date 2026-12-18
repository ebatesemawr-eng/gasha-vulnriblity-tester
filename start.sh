#!/bin/bash
KEY=57s7vhtg5m02aig2qfmea3ukr1
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Stopping old ZAP and backend processes..."
pkill -f zap-2.17.0.jar 2>/dev/null
pkill -f "php -S 127.0.0.1:8000" 2>/dev/null
sleep 3
pkill -9 -f zap-2.17.0.jar 2>/dev/null
rm -f ~/.ZAP/.homelock ~/.ZAP_daemon/.homelock

echo "Starting ZAP (can take up to a minute)..."
setsid nohup zaproxy -daemon -host 127.0.0.1 -port 8080 -dir ~/.ZAP_daemon -silent -notel \
  -config api.key=$KEY \
  -config api.addrs.addr.name=127.0.0.1 \
  -config api.addrs.addr.regex=false > /tmp/gasha-zap.log 2>&1 &

if ! ss -tln | grep -q ':9000 '; then
  echo "Starting test site on 9000..."
  (cd ~/testsite && PHP_CLI_SERVER_WORKERS=4 setsid nohup php -S 127.0.0.1:9000 > /tmp/gasha-site.log 2>&1 &)
fi

echo "Starting backend on 8000..."
(cd "$ROOT/Backend/backend" && ZAP_API_KEY=$KEY setsid nohup php -S 127.0.0.1:8000 index.php > /tmp/gasha-backend.log 2>&1 &)

if ! ss -tln | grep -q ':5173 '; then
  echo "Starting frontend on 5173..."
  (cd "$ROOT" && setsid nohup npm run dev > /tmp/gasha-frontend.log 2>&1 &)
fi

echo "Waiting for ZAP to answer..."
ok=0
for i in $(seq 1 90); do
  if curl -s "http://127.0.0.1:8080/JSON/core/view/version/?apikey=$KEY" | grep -q version; then ok=1; break; fi
  sleep 2
done

echo
if [ $ok = 1 ]; then
  echo "ZAP is up."
else
  echo "ZAP did NOT start. Last log lines:"
  tail -n 15 /tmp/gasha-zap.log
fi
echo
ss -tlnp 2>/dev/null | grep -E ':8080 |:8000 |:9000 |:5173 ' | awk '{print $4}'
echo
echo "Open http://localhost:5173/#scan"
