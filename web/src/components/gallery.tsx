"use client";

import { useAccount, useReadContract } from "wagmi";
import { IS_LIVE, SITE } from "@/config/site";
import { badges, claimState, lastIds, useBadges, useHeld } from "@/lib/badges";
import { useNow } from "@/lib/hooks";
import { BadgeCard } from "./badge-card";
import { Section } from "./ui";

/** The latest badges, claimable ones first. */
export function Gallery() {
  const { address } = useAccount();
  const now = useNow();
  const count = useReadContract({ ...badges, functionName: "badgeCount", query: { enabled: IS_LIVE, refetchInterval: 20_000 } }).data as bigint | undefined;
  const ids = lastIds(count, SITE.gallerySize);
  const { badges: list, isLoading } = useBadges(ids);
  const { held } = useHeld(address, ids);
  const sorted = [...list].sort((a, b) => Number(claimState(b, now) === "open") - Number(claimState(a, now) === "open"));
  return (
    <Section id="gallery" index="02" title="Latest badges" right={count != null ? <span className="num text-[11.5px] text-muted">{String(count)} created</span> : undefined}>
      {!IS_LIVE ? (
        <p className="text-sm text-muted">Badges show here once the contract is live.</p>
      ) : isLoading || count == null ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : !list.length ? (
        <p className="text-sm text-muted">No badges yet. Create the first one above.</p>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((b) => (
            <BadgeCard key={String(b.id)} b={b} now={now} held={held.has(String(b.id))} />
          ))}
        </div>
      )}
    </Section>
  );
}
