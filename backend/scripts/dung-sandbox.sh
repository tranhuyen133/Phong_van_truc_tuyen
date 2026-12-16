#!/usr/bin/env bash
# Dựng image sandbox cho runner (spec vong-code). Chạy từ thư mục backend: bash scripts/dung-sandbox.sh
set -euo pipefail
GOC="$(cd "$(dirname "$0")/../.." && pwd)"
docker build -q -t interview-sandbox-python:1 "$GOC/infra/sandbox/python"
docker build -q -t interview-sandbox-node:1 "$GOC/infra/sandbox/node"
echo "Đã dựng interview-sandbox-python:1 và interview-sandbox-node:1"
