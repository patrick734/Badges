"use client";

import Link from "next/link";
import { amount as fmt } from "@/lib/format";
import { claimState, MODE, span, type Badge } from "@/lib/badges";
import { BadgeArt } from "./badge-art";

/** A badge in a grid: its image, name, how it's given out and how many hold it. */
export function BadgeCard({ b, now, held }: { b: Badge; now: number; held?: boolean }) {
  const st = claimState(b, now);
  const how =
    st === "issued"
      ? "given by the creator"
      : st === "soldout"
        ? "all claimed"
        : st === "closed"
          ? "claims closed"
          : `${b.mode === MODE.Holders ? "holders can claim" : "anyone can claim"}${b.price > 0n ? ` · ${fmt(b.price)} HYPE` : " · free"}${b.claimUntil ? ` · ${span(b.claimUntil - now)} left` : ""}`;
  return (
    <Link href={`/badge/${b.id}`} className="panel flex items-center gap-3.5 p-3.5 hover:border-line-2 hover:bg-panel-2">
      <BadgeArt src={b.image} name={b.name} size={60} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-text">{b.name}</span>
        <span className={`num block truncate text-[11.5px] ${st === "open" ? "text-gold" : "text-muted"}`}>{how}</span>
        <span className="num block text-[11.5px] text-dim">
          #{String(b.id)} · {b.holders} holder{b.holders === 1 ? "" : "s"}
          {b.maxSupply ? ` of ${b.maxSupply}` : ""}
          {held && <span className="text-sea"> · you hold it</span>}
        </span>
      </span>
    </Link>
  );
}
