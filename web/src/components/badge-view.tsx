"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { isAddress, type Address } from "viem";
import { useAccount, usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { erc20Abi } from "@/lib/abis";
import { badges, claimState, dateOf, MODE, MODE_LABEL, parseWallets, span, useBadges } from "@/lib/badges";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { amount as fmt, short } from "@/lib/format";
import { confirmed, explain, useNow, useReadyWallet } from "@/lib/hooks";
import { BadgeArt } from "./badge-art";
import { Stat } from "./ui";

/** One badge: what it is, claiming it, dropping it, and (for the issuer) handing it out. */
export function BadgeView({ id }: { id: bigint }) {
  const qc = useQueryClient();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const now = useNow();
  const { address } = useAccount();
  const { ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const count = useReadContract({ ...badges, functionName: "badgeCount", query: { enabled: IS_LIVE } }).data as bigint | undefined;
  const exists = count != null && id < count;
  const { badges: list, refetch } = useBadges(exists ? [id] : []);
  const b = list[0];
  const mine = useReadContracts({
    allowFailure: false,
    contracts: [
      { ...badges, functionName: "balanceOf", args: [address!, id] },
      { ...badges, functionName: "canClaim", args: [id, address!] },
    ],
    query: { enabled: IS_LIVE && exists && !!address, refetchInterval: 15_000 },
  });
  const holds = ((mine.data?.[0] as bigint | undefined) ?? 0n) > 0n;
  const canClaim = !!mine.data?.[1];
  const gate = useReadContracts({
    allowFailure: true,
    contracts: [
      { address: b?.gateToken as Address, abi: erc20Abi, functionName: "symbol", chainId: ELYSIUM.id },
      { address: b?.gateToken as Address, abi: erc20Abi, functionName: "decimals", chainId: ELYSIUM.id },
      { address: b?.gateToken as Address, abi: erc20Abi, functionName: "balanceOf", args: [address ?? b?.issuer], chainId: ELYSIUM.id },
    ],
    query: { enabled: !!b && b.mode === MODE.Holders },
  }).data;
  const [list2, setList2] = useState("");
  const [revokeAddr, setRevokeAddr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tx?: string } | null>(null);

  if (!IS_LIVE) return <div className="panel p-5 text-[15px]">Badges open once the contract is live.</div>;
  if (count != null && !exists) return <div className="panel p-5 text-[15px]">There&apos;s no badge #{String(id)}.</div>;
  if (!b) return <div className="panel p-5 text-[15px] text-muted">Loading…</div>;

  const st = claimState(b, now);
  const isIssuer = address?.toLowerCase() === b.issuer.toLowerCase();
  const gSym = (gate?.[0]?.result as string | undefined) ?? "tokens";
  const gDec = (gate?.[1]?.result as number | undefined) ?? 18;
  const gBal = gate?.[2]?.result as bigint | undefined;
  const parsed = parseWallets(list2);

  const run = async (label: string, write: () => Promise<`0x${string}`>, done: string) => {
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      setBusy("Confirm in your wallet…");
      const hash = await write();
      setBusy(`${label}…`);
      await confirmed(pc!, hash);
      setMsg({ text: done, tx: hash });
      await Promise.all([refetch(), mine.refetch(), qc.invalidateQueries()]);
    } catch (e) {
      setMsg({ text: explain(e) });
    } finally {
      setBusy(null);
    }
  };
  const claim = () => run("Claiming", () => writeContractAsync({ ...badges, functionName: "claim", args: [b.id], value: b.price }), `"${b.name}" is in your wallet.`);
  const drop = () => run("Dropping", () => writeContractAsync({ ...badges, functionName: "drop", args: [b.id] }), "Dropped from your wallet.");
  const issue = () =>
    run("Handing out", () => writeContractAsync({ ...badges, functionName: "issue", args: [b.id, parsed.wallets] }), `Handed to ${parsed.wallets.length} wallet${parsed.wallets.length === 1 ? "" : "s"} (any that already had it were skipped).`).then(() => setList2(""));
  const revoke = () => run("Revoking", () => writeContractAsync({ ...badges, functionName: "revoke", args: [b.id, revokeAddr as Address] }), `Taken back from ${short(revokeAddr)}.`);
  const close = () => run("Closing", () => writeContractAsync({ ...badges, functionName: "closeClaims", args: [b.id] }), "Claims are closed for good. You can still hand it out yourself.");

  const why =
    st === "issued"
      ? "Only the creator hands this badge out."
      : st === "soldout"
        ? "All of this badge have been claimed."
        : st === "closed"
          ? "Claims for this badge are closed."
          : b.mode === MODE.Holders && gBal != null && gBal < b.gateMin
            ? `You need at least ${fmt(b.gateMin, gDec)} ${gSym} in this wallet (you hold ${fmt(gBal, gDec)}).`
            : null;

  return (
    <div className="space-y-4">
      <div className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-5">
          <BadgeArt src={b.image} name={b.name} size={120} />
          <div className="min-w-0 flex-1">
            <span className="label">Badge #{String(b.id)} · soulbound</span>
            <h1 className="mt-1 break-words text-[24px] font-semibold tracking-tight sm:text-[32px]">{b.name}</h1>
            {b.description && <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-soft">{b.description}</p>}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat label="Holders" accent="gold" value={String(b.holders)} sub={b.maxSupply ? `${b.minted} of ${b.maxSupply} given out` : `${b.minted} given out`} />
          <Stat label="How to get it" value={MODE_LABEL[b.mode].split(" ").slice(0, 2).join(" ")} sub={b.mode === MODE.Holders ? `${fmt(b.gateMin, gDec)}+ ${gSym}` : MODE_LABEL[b.mode].split(" ").slice(2).join(" ") || " "} />
          <Stat label="Price" value={b.mode === MODE.Issued ? "—" : b.price > 0n ? fmt(b.price) : "Free"} sub={b.price > 0n ? "HYPE" : " "} />
          <Stat
            label="Claims"
            accent="sea"
            value={st === "open" ? (b.claimUntil ? span(b.claimUntil - now) : "Open") : st === "issued" ? "—" : st === "soldout" ? "All claimed" : "Closed"}
            sub={st === "open" && b.claimUntil ? `left · until ${dateOf(b.claimUntil)}` : " "}
          />
        </div>
        <p className="num mt-3 text-[11.5px] leading-relaxed text-muted">
          Created by{" "}
          <a href={`/wallet/${b.issuer}`} className="hover:text-sea">
            {short(b.issuer)}
          </a>
          {isIssuer && <span className="text-gold"> (you)</span>} on {dateOf(b.createdAt)} · {b.revocable ? <span className="text-amber">the creator can take it back from a wallet</span> : "nobody but the holder can remove it"}
          {b.mode === MODE.Holders && (
            <>
              {" "}
              · {gSym}{" "}
              <a href={explorerAddress(b.gateToken)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
                {short(b.gateToken)}
              </a>
            </>
          )}
        </p>
      </div>

      <div className="panel p-4 sm:p-5">
        {holds ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-soft">
              <span className="text-gold">You hold this badge.</span> It can&apos;t be moved to another wallet. You can drop it if you don&apos;t want it.
            </p>
            <button onClick={() => void drop()} disabled={!!busy} className="btn h-10">
              Drop it
            </button>
          </div>
        ) : !address ? (
          <p className="text-[14px] text-muted">Connect your wallet to claim or check this badge.</p>
        ) : canClaim ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-soft">
              {b.mode === MODE.Holders ? `You hold enough ${gSym} to claim this badge.` : "You can claim this badge."} One per wallet{b.price > 0n ? `, ${fmt(b.price)} HYPE` : ", free (only gas)"}.
            </p>
            <button onClick={() => void claim()} disabled={!!busy} className="btn btn-gold h-11 sm:w-56">
              {busy ?? "Claim badge"}
            </button>
          </div>
        ) : (
          <p className="text-[14px] text-muted">{why ?? "This wallet can't claim this badge."}</p>
        )}
      </div>

      {isIssuer && (
        <div className="panel space-y-4 p-4 sm:p-5">
          <span className="label">You created this badge</span>
          <div>
            <span className="label">Hand it out · wallets, one per line or separated by commas (up to {SITE.limits.issueBatch} at a time)</span>
            <textarea
              value={list2}
              onChange={(e) => setList2(e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder={"0x1234…\n0x5678…"}
              className="num mt-2 w-full resize-y border border-line bg-panel-2 p-3 text-[12.5px] outline-none focus:border-gold/60"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="num text-[11.5px] text-muted">
                {parsed.wallets.length} wallet{parsed.wallets.length === 1 ? "" : "s"}
                {parsed.errors.length > 0 && <span className="text-amber"> · {parsed.errors[0]}</span>}
                {parsed.wallets.length > SITE.limits.issueBatch && <span className="text-amber"> · split the list into batches of {SITE.limits.issueBatch}</span>}
              </span>
              <button
                onClick={() => void issue()}
                disabled={!!busy || !parsed.wallets.length || parsed.errors.length > 0 || parsed.wallets.length > SITE.limits.issueBatch}
                className="btn btn-gold h-10"
              >
                Hand out
              </button>
            </div>
          </div>
          {b.revocable && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <input value={revokeAddr} onChange={(e) => setRevokeAddr(e.target.value.trim())} placeholder="take it back from 0x…" spellCheck={false} className="num h-10 min-w-0 flex-1 border border-line bg-panel-2 px-3 text-[12.5px] outline-none focus:border-gold/60" />
              <button onClick={() => void revoke()} disabled={!!busy || !isAddress(revokeAddr)} className="btn btn-sea h-10">
                Take back
              </button>
            </div>
          )}
          {b.mode !== MODE.Issued && !b.closed && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[13px] text-soft">
              <span>Stop claims for good. You can still hand it out yourself afterwards.</span>
              <button onClick={() => void close()} disabled={!!busy} className="btn h-10">
                Close claims
              </button>
            </div>
          )}
        </div>
      )}

      {(busy || msg) && (
        <p className="num text-[12.5px] text-soft">
          {busy ?? msg?.text}{" "}
          {!busy && msg?.tx && (
            <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
              tx ↗
            </a>
          )}
        </p>
      )}
    </div>
  );
}
