"use client";

import Link from "next/link";
import { useAccount } from "wagmi";
import { IS_LIVE } from "@/config/site";
import { Collection } from "./collection";
import { Section } from "./ui";

/** The connected wallet's badges and the ones it created, with a link to its public profile. */
export function Mine() {
  const { address } = useAccount();
  return (
    <Section
      id="mine"
      index="03"
      title="My badges"
      right={
        address ? (
          <Link href={`/wallet/${address}`} className="num text-[11.5px] text-sea hover:underline">
            public profile →
          </Link>
        ) : undefined
      }
    >
      {!IS_LIVE ? (
        <p className="text-sm text-muted">Your badges show here once the contract is live.</p>
      ) : !address ? (
        <p className="text-sm text-muted">Connect your wallet to see your badges and the ones you created.</p>
      ) : (
        <Collection account={address} showCreated />
      )}
    </Section>
  );
}
