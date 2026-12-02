"use client";

import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { IS_LIVE } from "@/config/site";
import { badges, useBadges, useHeld } from "@/lib/badges";
import { useNow } from "@/lib/hooks";
import { BadgeCard } from "./badge-card";

/** The badges a wallet holds right now (and, optionally, the ones it created). */
export function Collection({ account, showCreated = false }: { account: Address; showCreated?: boolean }) {
  const now = useNow();
  const q = { enabled: IS_LIVE, refetchInterval: 20_000 };
  const received = useReadContract({ ...badges, functionName: "badgesReceived", args: [account], query: q }).data as bigint[] | undefined;
  const created = useReadContract({ ...badges, functionName: "badgesBy", args: [account], query: { ...q, enabled: IS_LIVE && showCreated } }).data as bigint[] | undefined;
  const rIds = [...new Set((received ?? []).map(String))].map(BigInt).reverse();
  const { held, isLoading } = useHeld(account, rIds);
  const heldIds = rIds.filter((id) => held.has(String(id)));
  const cIds = [...new Set((created ?? []).map(String))].map(BigInt).reverse();
  const { badges: heldList } = useBadges(heldIds);
  const { badges: createdList } = useBadges(cIds);
  return (
    <div className="space-y-4">
      <div>
        <span className="label">Holds {heldIds.length}</span>
        {received == null || isLoading ? (
          <p className="mt-2 text-sm text-muted">Loading…</p>
        ) : !heldIds.length ? (
          <p className="mt-2 text-sm text-muted">No badges yet.</p>
        ) : (
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {heldList.map((b) => (
              <BadgeCard key={String(b.id)} b={b} now={now} />
            ))}
          </div>
        )}
      </div>
      {showCreated && cIds.length > 0 && (
        <div>
          <span className="label">Created {cIds.length}</span>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {createdList.map((b) => (
              <BadgeCard key={String(b.id)} b={b} now={now} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
