#!/usr/bin/env bash
set -euo pipefail

APP_PORT="${APP_PORT:-8080}"
BASE_URL="http://localhost:${APP_PORT}"

echo "=== Test 1: HTML page returns HTTP 200 and 5 apples ==="
HTTP_CODE=$(curl -s -o /tmp/apples_home.html -w "\%{http_code}" "${BASE_URL}/")
if [ "$HTTP_CODE" -ne 200 ]; then
  echo "FAIL: Expected HTTP 200, got ${HTTP_CODE}"
  exit 1
fi

grep -q "Hello World!" /tmp/apples_home.html || { echo "FAIL: 'Hello World!' missing from HTML"; exit 1; }
grep -q '<div class="count">5</div>' /tmp/apples_home.html || { echo "FAIL: Expected 5 apples in HTML"; exit 1; }
rm -f /tmp/apples_home.html
echo "PASS: HTML page returned HTTP 200 with 5 apples."

echo "=== Test 2: API endpoint & Round-Robin Load Balancing ==="
SEEN_APP1=0
SEEN_APP2=0
for i in 1 2 3 4 5 6; do
  RESP=$(curl -fsS "${BASE_URL}/api/apples")
  echo "  Request #${i}:${RESP}"
  echo "$RESP" | grep -q '"qty":5' || { echo "FAIL: Expected qty:5 in API response"; exit 1; }
  echo "$RESP" | grep -q '"servedBy":"app-1"' && SEEN_APP1=1 || true
  echo "$RESP" | grep -q '"servedBy":"app-2"' && SEEN_APP2=1 || true
done

if [ "$SEEN_APP1" -ne 1 ] \vert{}\vert{} [ "$SEEN_APP2" -ne 1 ]; then
  echo "FAIL: Load balancer did not distribute traffic across both app-1 and app-2"
  exit 1
fi
echo "PASS: Load balancer distributed requests across both app-1 and app-2."

echo "=== Test 3: MongoDB contains all 4 seeded fruit records ==="
DOC_COUNT=$(docker exec apples-mongo mongosh --quiet fruits_db --eval "db.fruits.countDocuments()")
if [ "$DOC_COUNT" -ne 4 ]; then
  echo "FAIL: Expected 4 documents in fruits_db.fruits, found ${DOC_COUNT}"
  exit 1
fi
echo "PASS: MongoDB contains all 4 fruit documents."

echo "=== Test 4: Network isolation (Nginx cannot reach MongoDB) ==="
if docker exec apples-nginx-lb ping -c 1 -W 2 mongo >/dev/null 2>&1; then
  echo "FAIL: Nginx should NOT be able to reach MongoDB directly"
  exit 1
fi
echo "PASS: Network isolation verified."

echo "=== ALL TESTS PASSED ==="
