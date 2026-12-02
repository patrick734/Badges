#!/usr/bin/env bash
# Verifies the Badges contracts on the Elysium explorer (Blockscout).
#
#   OWNER=0x… ./script/verify.sh <vault> <badges>
# TREASURY, CREATE_FEE and CUT_BPS default to what the deploy script used (OWNER, 0.02 HYPE, 500).
set -euo pipefail
cd "$(dirname "$0")/.."
VAULT=${1:?Usage: OWNER=0x… ./script/verify.sh <vault> <badges>}
BADGES=${2:?}
OWNER=${OWNER:?Set OWNER to the owner (the deployer by default)}
TREASURY=${TREASURY:-$OWNER}
V=(--chain 99901 --verifier blockscout --verifier-url https://elysium.kinetiq.xyz/api/ --watch)
forge verify-contract "$VAULT" src/BadgeFeeVault.sol:BadgeFeeVault "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address)' "$OWNER" "$TREASURY")"
forge verify-contract "$BADGES" src/Badges.sol:Badges "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address,uint256,uint16)' "$OWNER" "$VAULT" "${CREATE_FEE:-20000000000000000}" "${CUT_BPS:-500}")"
