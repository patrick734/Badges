"use client";

import { getAddress, isAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { ELYSIUM, IS_LIVE, SITE } from "@/config/site";
import { badgesAbi } from "./abis";

export const ZERO = "0x0000000000000000000000000000000000000000" as Address;
export const DAY = 86_400;
export const badges = { address: SITE.addresses.badges as Address, abi: badgesAbi, chainId: ELYSIUM.id } as const;

/** Matches the contract's Mode enum. */
export const MODE = { Issued: 0, Open: 1, Holders: 2 } as const;
export const MODE_LABEL = ["Issued by the creator", "Anyone can claim", "Holders can claim"] as const;

export type Badge = {
  id: bigint;
  issuer: Address;
  mode: number;
  revocable: boolean;
  closed: boolean;
  createdAt: number;
  claimUntil: number;
  maxSupply: number;
  minted: number;
  holders: number;
  gateToken: Address;
  gateMin: bigint;
  price: bigint;
  name: string;
  description: string;
  image: string;
};

/** Reads badges by id. */
export function useBadges(ids: readonly bigint[]) {
  const q = useReadContracts({
    allowFailure: false,
    contracts: ids.map((id) => ({ ...badges, functionName: "getBadge" as const, args: [id] as const })),
    query: { enabled: IS_LIVE && ids.length > 0, refetchInterval: 20_000 },
  });
  const list: Badge[] = (q.data ?? []).map((r, i) => {
    const b = r as Record<string, unknown>;
    return {
      ...(b as unknown as Badge),
      id: ids[i],
      mode: Number(b.mode),
      createdAt: Number(b.createdAt),
      claimUntil: Number(b.claimUntil),
      maxSupply: Number(b.maxSupply),
      minted: Number(b.minted),
      holders: Number(b.holders),
    };
  });
  return { badges: list, refetch: q.refetch, isLoading: q.isLoading && ids.length > 0 };
}

/** Which of `ids` the wallet holds right now. */
export function useHeld(account: Address | undefined, ids: readonly bigint[]) {
  const q = useReadContracts({
    allowFailure: false,
    contracts: ids.map((id) => ({ ...badges, functionName: "balanceOf" as const, args: [account!, id] as const })),
    query: { enabled: IS_LIVE && !!account && ids.length > 0, refetchInterval: 20_000 },
  });
  const held = new Set<string>();
  (q.data ?? []).forEach((v, i) => {
    if ((v as bigint) > 0n) held.add(String(ids[i]));
  });
  return { held, refetch: q.refetch, isLoading: q.isLoading && ids.length > 0 };
}

export type ClaimState = "issued" | "open" | "closed" | "soldout";
export function claimState(b: Badge, now: number): ClaimState {
  if (b.mode === MODE.Issued) return "issued";
  if (b.maxSupply && b.minted >= b.maxSupply) return "soldout";
  if (b.closed || (b.claimUntil && now >= b.claimUntil)) return "closed";
  return "open";
}

export const lastIds = (count: bigint | undefined, n: number) => {
  const c = Number(count ?? 0n);
  return Array.from({ length: Math.min(c, n) }, (_, i) => BigInt(c - 1 - i));
};

/** https:// images as they are, ipfs:// through the configured gateway; anything else isn't shown. */
export function imageUrl(src: string): string | null {
  const s = src.trim();
  if (/^ipfs:\/\/[\w./-]+$/i.test(s)) return SITE.ipfsGateway + s.slice(7).replace(/^ipfs\//, "");
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return null;
}

/** Reads a pasted list of wallets (one per line, or separated by commas or spaces). */
export function parseWallets(text: string): { wallets: Address[]; errors: string[] } {
  const errors: string[] = [];
  const seen = new Set<string>();
  const wallets: Address[] = [];
  text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .forEach((w) => {
      if (!isAddress(w)) return void errors.push(`"${w.slice(0, 20)}" isn't a wallet address.`);
      const a = getAddress(w);
      if (!seen.has(a)) (seen.add(a), wallets.push(a));
    });
  return { wallets, errors };
}

/** "3d 4h", "5h 12m", "40s" */
export function span(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / DAY);
  const h = Math.floor((s % DAY) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d >= 1) return h ? `${d}d ${h}h` : `${d}d`;
  if (h >= 1) return m ? `${h}h ${m}m` : `${h}h`;
  if (m >= 1) return `${m}m`;
  return `${s}s`;
}

export const dateOf = (t: number) => new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
