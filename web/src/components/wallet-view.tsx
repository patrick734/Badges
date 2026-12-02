"use client";

import { getAddress, type Address } from "viem";
import { IS_LIVE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";
import { Collection } from "./collection";

/** A wallet's public badge profile: what it holds and what it created. */
export function WalletView({ account }: { account: Address }) {
  const a = getAddress(account);
  return (
    <div className="space-y-4">
      <div className="panel p-4 sm:p-5">
        <span className="label">Badges of</span>
        <h1 className="num mt-1 break-all text-[18px] font-semibold sm:text-[22px]">
          <a href={explorerAddress(a)} target="_blank" rel="noreferrer" className="hover:text-sea">
            {a}
          </a>
        </h1>
      </div>
      <div className="panel p-4 sm:p-5">{IS_LIVE ? <Collection account={a} showCreated /> : <p className="text-sm text-muted">Badges show here once the contract is live.</p>}</div>
    </div>
  );
}
