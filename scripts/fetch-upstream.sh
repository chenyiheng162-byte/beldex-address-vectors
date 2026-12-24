#!/bin/sh
# Fetch the official implementations at fixed commits into upstream/ (not redistributed here).
set -eu
cd "$(dirname "$0")/.."
mkdir -p upstream
get() {
  [ -d "upstream/$1" ] || git init -q "upstream/$1"
  git -C "upstream/$1" fetch -q --depth 1 "https://github.com/$2" "$3"
  git -C "upstream/$1" checkout -q --detach FETCH_HEAD
}
get beldex-js-address-validator Beldex-Coin/beldex-js-address-validator 0e759a5012d73e3c4fef86644d89342cbc691071
get beldex-python-address-generator Beldex-Coin/beldex-python-address-generator ecd716b85bf4232440d338becc88dd6cdece54c1
get beldex-java-address-validator Beldex-Coin/beldex-java-address-validator 49496dbbdf37b58b0df5d2cc90bbe036b3e2e200
get beldex-rs Beldex-Coin/beldex-rs cfb1c3a76713249595162f79f7ceeb76cf2002e5
