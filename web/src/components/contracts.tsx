"use client";

import { SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";
import { Section } from "./ui";

/** What the contracts guarantee, and every address worth checking. */
export function Contracts() {
  const a = SITE.addresses;
  const rows: [string, string][] = [
    ["Badges (all badges, ERC-1155)", a.badges],
    ["Fee vault", a.feeVault],
    ["$" + SITE.brand.ticker + " token", a.token],
  ];
  const rules = [
    "Badges are soulbound: they can be given and dropped, never transferred or sold. A wallet holds at most one of each badge.",
    "Only a badge's creator can hand it out. Claims follow the rules set at creation: open to anyone, or to holders of a token, with an optional price, limit and closing time.",
    "A holder can always drop a badge. The creator can take one back only if the badge was created as revocable, and that's shown on the badge page.",
    "On a paid claim the creator gets the price minus a cut (5% at launch, never more than 10%) that goes to the fee vault.",
    "Each badge's name, description and image are served on-chain as metadata, so wallets and explorers can show them.",
    "The team can change the creation fee (capped at 1 HYPE) and the cut within its cap, nothing else.",
  ];
  return (
    <Section id="contracts" index="04" title="Contracts & guarantees">
      <div className="grid gap-5 lg:grid-cols-2">
        <ul className="space-y-2 text-[13.5px] leading-relaxed text-soft">
          {rules.map((r) => (
            <li key={r} className="flex gap-2.5">
              <span className="num text-gold">›</span>
              {r}
            </li>
          ))}
        </ul>
        <div className="divide-y divide-line self-start border border-line">
          {rows.map(([label, addr]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
              <span className="text-[13px] text-soft">{label}</span>
              {addr ? (
                <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="num break-all text-[11.5px] text-sea hover:underline">
                  {addr} ↗
                </a>
              ) : (
                <span className="num text-[11.5px] text-dim">at launch</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
