# Badges ($BDG)

Soulbound badges on **Elysium mainnet** (chain 99901). Projects create badges for their holders, early users,
contributors and event guests; badges can't be sold or transferred, so a badge in a wallet means that wallet earned it.

| Folder | What's in it |
|---|---|
| `contracts/` | Foundry: `Badges` (ERC-1155, soulbound), `BadgeFeeVault`, tests (incl. a fuzz test of paid claims and supply), deploy and verify scripts |
| `web/` | Next.js site: create a badge, latest badges, my badges, a page per badge (claim, drop, hand out, take back), a public profile per wallet, docs |
| `brand/` | Token image, X profile picture and banner |

## The contract

One ERC-1155 contract; each badge is a token id. Transfers between wallets revert, and a wallet holds at most one of
each badge.

- **create(…)** with the creation fee. Fields: name (up to 60 bytes), description (500), image link (300), and how the
  badge is given out:
  - `Issued`: only the creator hands it out, up to 200 wallets per `issue` call.
  - `Open`: anyone can `claim` one.
  - `Holders`: wallets holding at least `gateMin` of `gateToken` when they claim.
  - Claimable badges can have a HYPE price, a maximum supply and a closing time. The creator can also `issue` any badge
    directly, and can `closeClaims` for good.
- **Paid claims:** the creator gets the price minus `cutBps` (5% at launch, capped at 10%), which goes to the fee vault.
- **Dropping and taking back:** a holder can always `drop` a badge. The creator can `revoke` one only if the badge was
  created as revocable (fixed at creation, shown on the badge page).
- **Metadata:** `uri(id)` returns the badge's metadata as on-chain JSON, with name, description and image, escaped so
  user text can't break it.
- **Owner:** can change the creation fee (cap 1 HYPE) and the cut within its cap, nothing else.

## Tests

```bash
cd contracts && npm install && forge test        # 9 tests incl. a fuzz test of paid claims and the supply cap
cd ../web && npm install && npm run typecheck && npm run build
```

The site was also tested end to end on a local chain:
- a paid, capped open badge: the creator received the price minus the 5% cut, and a second claimer saw "all claimed";
- a holders-only badge: refused without the token, claimed after receiving it;
- an issued, revocable badge: handed to two wallets, taken back from one, dropped by the other;
- public profiles;
- a failing transaction reported as a failure.

## Launch runbook

1. **Deploy** from a fresh wallet: `forge script script/Deploy.s.sol --rpc-url https://rpc.elysium.kinetiq.xyz --broadcast --account <keystore>`.
   Optional env: `OWNER`, `TREASURY`, `CREATE_FEE` (wei), `CUT_BPS`.
2. **Verify**: `OWNER=0x… ./script/verify.sh <vault> <badges>`.
3. **Fill in `web/src/config/site.ts`** (`badges`, `feeVault`) and put the site on Vercel (root `web`).
4. **Before launching $BDG**: `python3 tools/launch-check.py bots` from the Flip repo; afterwards its `report` command.
5. **After $BDG launches**: set `addresses.token`.
