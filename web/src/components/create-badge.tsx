"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { isAddress, parseEther, parseEventLogs, parseUnits, type Address } from "viem";
import { usePublicClient, useReadContract, useReadContracts, useWriteContract } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { badgesAbi, erc20Abi } from "@/lib/abis";
import { badges, DAY, dateOf, imageUrl, MODE, MODE_LABEL, ZERO } from "@/lib/badges";
import { explorerTx } from "@/lib/chain";
import { amount as fmt } from "@/lib/format";
import { confirmed, explain, useReadyWallet } from "@/lib/hooks";
import { BadgeArt } from "./badge-art";
import { Section } from "./ui";

const input = "num h-11 w-full border border-line bg-panel-2 px-3 text-[13px] outline-none focus:border-gold/60";
const chip = (on: boolean) => `chip ${on ? "border-gold/60 text-gold" : "text-muted"}`;
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Create a badge: what it looks like, and how people get it. */
export function CreateBadge() {
  const qc = useQueryClient();
  const pc = usePublicClient({ chainId: ELYSIUM.id });
  const { ensure } = useReadyWallet();
  const { writeContractAsync } = useWriteContract();
  const fee = useReadContract({ ...badges, functionName: "fee", query: { enabled: IS_LIVE } }).data as bigint | undefined;
  const cutBps = useReadContract({ ...badges, functionName: "cutBps", query: { enabled: IS_LIVE } }).data as number | undefined;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [mode, setMode] = useState<number>(MODE.Open);
  const [gate, setGate] = useState("");
  const [gateMin, setGateMin] = useState("");
  const [price, setPrice] = useState("");
  const [cap, setCap] = useState("");
  const [days, setDays] = useState(0);
  const [revocable, setRevocable] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tx?: string; id?: bigint } | null>(null);

  const gateOk = isAddress(gate);
  const gateMeta = useReadContracts({
    allowFailure: true,
    contracts: [
      { address: gate as Address, abi: erc20Abi, functionName: "symbol", chainId: ELYSIUM.id },
      { address: gate as Address, abi: erc20Abi, functionName: "decimals", chainId: ELYSIUM.id },
    ],
    query: { enabled: mode === MODE.Holders && gateOk },
  }).data;
  const gateSymbol = gateMeta?.[0]?.result as string | undefined;
  const gateDecimals = gateMeta?.[1]?.result as number | undefined;

  const problems: string[] = [];
  if (bytes(name) > SITE.limits.name) problems.push(`The name is over ${SITE.limits.name} bytes.`);
  if (bytes(description) > SITE.limits.description) problems.push(`The description is over ${SITE.limits.description} bytes.`);
  if (image && !imageUrl(image)) problems.push("The image must be an https:// or ipfs:// link.");
  if (bytes(image) > SITE.limits.image) problems.push(`The image link is over ${SITE.limits.image} bytes.`);
  let minAmount = 0n;
  if (mode === MODE.Holders) {
    if (!gateOk) problems.push("Paste the token holders must hold.");
    else if (gateDecimals == null) problems.push("That isn't a token on Elysium.");
    try {
      minAmount = gateMin && gateDecimals != null ? parseUnits(gateMin, gateDecimals) : 0n;
    } catch {
      minAmount = 0n;
    }
    if (gateDecimals != null && minAmount === 0n) problems.push("Set how much of it they must hold.");
  }
  let priceWei = 0n;
  try {
    priceWei = mode !== MODE.Issued && price ? parseEther(price) : 0n;
  } catch {
    problems.push("The price isn't a number.");
  }
  // Price, limit and closing time only apply to claimable badges; values typed earlier are ignored for issued ones.
  const capNum = mode !== MODE.Issued && cap ? Math.floor(Number(cap)) : 0;
  if (mode !== MODE.Issued && cap && !(capNum > 0 && capNum < 2 ** 32)) problems.push("The limit must be a whole number above zero.");
  const ready = IS_LIVE && !!name.trim() && fee != null && problems.length === 0 && !busy;

  const create = async () => {
    if (!ready || fee == null) return;
    setMsg(null);
    try {
      setBusy("Preparing…");
      await ensure();
      setBusy("Create the badge: confirm in wallet…");
      const claimUntil = mode !== MODE.Issued && days ? Math.floor(Date.now() / 1000) + days * DAY : 0;
      const hash = await writeContractAsync({
        ...badges,
        functionName: "create",
        args: [
          {
            mode,
            revocable,
            claimUntil,
            maxSupply: capNum,
            gateToken: mode === MODE.Holders ? (gate as Address) : ZERO,
            gateMin: mode === MODE.Holders ? minAmount : 0n,
            price: priceWei,
            name: name.trim(),
            description: description.trim(),
            image: image.trim(),
          },
        ],
        value: fee,
      });
      setBusy("Creating…");
      const r = await confirmed(pc!, hash);
      const id = parseEventLogs({ abi: badgesAbi, logs: r.logs, eventName: "BadgeCreated" })[0]?.args.id;
      setMsg({ text: `Badge #${id ?? "?"} "${name.trim()}" is created.${mode === MODE.Issued ? " Open it to hand it out." : " Share its page so people can claim it."}`, tx: hash, id });
      // Start the next badge from a clean form, so no setting carries over by accident.
      setName("");
      setDescription("");
      setImage("");
      setGate("");
      setGateMin("");
      setPrice("");
      setCap("");
      setDays(0);
      setRevocable(false);
      await qc.invalidateQueries();
    } catch (e) {
      setMsg({ text: explain(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section id="create" index="01" title="Create a badge">
      <div className="grid gap-5 lg:grid-cols-[auto_1fr_1fr]">
        <div className="flex flex-col items-center gap-2">
          <BadgeArt src={image} name={name || "badge"} size={128} />
          <span className="num max-w-[140px] truncate text-center text-[12px] text-soft">{name || "Your badge"}</span>
        </div>
        <div className="space-y-4">
          <div>
            <span className="label">Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Early supporter" className={`${input} mt-2 font-sans`} />
          </div>
          <div>
            <span className="label">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Who it's for and why"
              className="mt-2 w-full resize-y border border-line bg-panel-2 p-3 text-[13px] leading-relaxed outline-none focus:border-gold/60"
            />
          </div>
          <div>
            <span className="label">Image link (https:// or ipfs://, square works best)</span>
            <input value={image} onChange={(e) => setImage(e.target.value.trim())} placeholder="ipfs://… or https://…/badge.png" spellCheck={false} className={`${input} mt-2`} />
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <span className="label">Who gets it</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MODE_LABEL.map((l, i) => (
                <button key={l} onClick={() => setMode(i)} className={chip(mode === i)}>
                  {l}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12px] text-muted">
              {mode === MODE.Issued
                ? "Only you hand it out, to up to 200 wallets per transaction."
                : mode === MODE.Open
                  ? "Anyone can claim one per wallet. You can also hand it out yourself."
                  : "Wallets holding enough of a token when they claim can claim one. You can also hand it out yourself."}
            </p>
          </div>
          {mode === MODE.Holders && (
            <div className="grid grid-cols-[1fr_120px] gap-2">
              <input value={gate} onChange={(e) => setGate(e.target.value.trim())} placeholder="token address 0x…" spellCheck={false} className={input} />
              <input value={gateMin} onChange={(e) => setGateMin(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={`min ${gateSymbol ?? ""}`} inputMode="decimal" className={input} />
            </div>
          )}
          {mode !== MODE.Issued && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="label">Price (HYPE, empty = free)</span>
                  <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0" inputMode="decimal" className={`${input} mt-2`} />
                </div>
                <div>
                  <span className="label">Most that can exist</span>
                  <input value={cap} onChange={(e) => setCap(e.target.value.replace(/[^0-9]/g, ""))} placeholder="no limit" inputMode="numeric" className={`${input} mt-2`} />
                </div>
              </div>
              <div>
                <span className="label">Claims close</span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SITE.claimDays.map((d) => (
                    <button key={d} onClick={() => setDays(d)} className={chip(days === d)}>
                      {d ? `in ${d} day${d > 1 ? "s" : ""}` : "never"}
                    </button>
                  ))}
                </div>
                {days > 0 && <p className="num mt-1.5 text-[11.5px] text-muted">Closes {dateOf(Math.floor(Date.now() / 1000) + days * DAY)}</p>}
              </div>
            </>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-soft">
            <input type="checkbox" checked={revocable} onChange={(e) => setRevocable(e.target.checked)} className="mt-0.5 accent-[var(--color-gold)]" />
            <span>
              I can take it back from a wallet <span className="text-muted">(can&apos;t be changed later; holders see it on the badge page)</span>
            </span>
          </label>
        </div>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="num border border-line bg-panel-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
          Fee: {fee != null ? `${fmt(fee)} HYPE per badge` : IS_LIVE ? "…" : "set at launch"}
          {cutBps != null && ` · on paid claims ${cutBps / 100}% goes to the fee vault, the rest to you`}
          <br />
          Badges can&apos;t be transferred or sold: they stay in the wallet that got them. A holder can always drop one they don&apos;t want.
          {problems.length > 0 && (
            <ul className="mt-1.5 text-amber">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
        <button onClick={() => void create()} disabled={!ready} className="btn btn-gold h-12 lg:w-60">
          {busy ?? (IS_LIVE ? "Create badge" : "Opens at launch")}
        </button>
      </div>
      {msg && (
        <p className="num mt-3 text-[12.5px] text-soft">
          {msg.text}{" "}
          {msg.id != null && (
            <Link href={`/badge/${msg.id}`} className="text-gold hover:underline">
              open it →
            </Link>
          )}{" "}
          {msg.tx && (
            <a href={explorerTx(msg.tx)} target="_blank" rel="noreferrer" className="text-sea hover:underline">
              tx ↗
            </a>
          )}
        </p>
      )}
    </Section>
  );
}
