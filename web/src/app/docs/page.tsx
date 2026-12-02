import type { Metadata } from "next";
import { Bullets, DocLayout, type DocSection } from "@/components/doc-layout";
import { ELYSIUM, SITE } from "@/config/site";
import { explorerAddress } from "@/lib/chain";

export const metadata: Metadata = { title: `Docs · ${SITE.brand.name}` };

function A({ address }: { address?: string }) {
  if (!address) return <span className="num text-[12px] text-dim">at launch</span>;
  return (
    <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="num break-all text-[12px] text-sea hover:underline">
      {address} ↗
    </a>
  );
}

export default function Docs() {
  const t = SITE.brand.ticker;
  const sections: DocSection[] = [
    {
      id: "what",
      title: "What Badges does",
      body: (
        <p>
          Badges lets anyone create soulbound badges on Elysium (chain {ELYSIUM.id}): tokens that stay in the wallet that got them and can&apos;t be sold or transferred. Projects use them to
          recognise holders, early users, contributors and event guests; a wallet&apos;s badges show what it has taken part in.
        </p>
      ),
    },
    {
      id: "create",
      title: "Creating a badge",
      body: (
        <Bullets
          items={[
            <>Give it a name, a description and an image (an https:// or ipfs:// link; square works best).</>,
            <>Choose who gets it: only wallets you hand it to, anyone who claims, or wallets holding at least an amount of a token you name when they claim.</>,
            <>For claimable badges you can set a price in HYPE, a limit on how many can exist and a closing time.</>,
            <>Decide whether you can take a badge back from a wallet. This is fixed at creation and shown on the badge page.</>,
          ]}
        />
      ),
    },
    {
      id: "claim",
      title: "Claiming and holding",
      body: (
        <Bullets
          items={[
            <>Open a badge&apos;s page and press Claim. Each wallet can hold one of each badge.</>,
            <>Holder badges check your balance when you claim. A wallet that later sells its tokens keeps the badge.</>,
            <>You can drop a badge you don&apos;t want. Every wallet has a public profile page listing the badges it holds and the ones it created.</>,
          ]}
        />
      ),
    },
    {
      id: "token",
      title: `Fees and $${t}`,
      body: (
        <p>
          Creating a badge costs a flat fee in HYPE. On paid claims, the creator gets the price minus a small cut; free claims and handing badges out cost only gas. Fees go to the fee vault,
          which sends them only to the treasury. ${t} is the Badges token on Montra.
        </p>
      ),
    },
    {
      id: "contracts",
      title: "Contracts & addresses",
      body: (
        <div className="space-y-2">
          {[
            ["Badges", SITE.addresses.badges],
            ["Fee vault", SITE.addresses.feeVault],
            [`$${t} token`, SITE.addresses.token],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
              <span className="text-text">{k}</span>
              <A address={v || undefined} />
            </div>
          ))}
        </div>
      ),
    },
    {
      id: "devs",
      title: "For developers",
      body: (
        <p>
          Badges is one ERC-1155 contract: each badge is a token id. Check a wallet with <span className="num">balanceOf(wallet, id)</span> (1 = holds it), or with{" "}
          <span className="num">badgesReceived(wallet)</span>; read a badge with <span className="num">getBadge(id)</span>; <span className="num">uri(id)</span> returns its metadata as
          on-chain JSON. Gate your own app on a badge by checking the balance. Events: <span className="num">BadgeCreated</span>, <span className="num">Claimed</span>,{" "}
          <span className="num">Issued</span>, <span className="num">Revoked</span>, <span className="num">Dropped</span>.
        </p>
      ),
    },
  ];
  return (
    <DocLayout
      label="Docs"
      title={`How ${SITE.brand.name} works`}
      summary={<p>Create a badge, decide who can get it, and it stays in their wallet: it can&apos;t be sold or transferred.</p>}
      sections={sections}
    />
  );
}
