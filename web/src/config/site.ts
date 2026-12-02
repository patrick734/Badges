/**
 * Every setting for the Badges site lives here. Until the contract's address is set, the site shows its pre-launch state.
 */

export const SITE = {
  brand: {
    name: "Badges",
    ticker: "BDG",
    tagline: "Soulbound badges on Elysium. Reward your holders, early users and contributors with badges that stay in their wallet.",
  },

  /** On-chain addresses on Elysium mainnet (chain 99901). Empty = not deployed yet. */
  addresses: {
    badges: "0x1D814E08d9cE4BA5b038eda132E9e9060c7AE919" as `0x${string}` | "",
    feeVault: "0x515443D7BB93682C4Cc1b6A053F38E5a855587EB" as `0x${string}` | "",
    /** The $BDG token, once launched on Montra. */
    token: "0xc43838f550b75d3ecb14fc8210f901ca9a44a36e" as `0x${string}` | "",
  },

  /** How ipfs:// images are shown. */
  ipfsGateway: "https://ipfs.io/ipfs/",
  /** How many of the latest badges the gallery reads. */
  gallerySize: 48,
  /** Quick picks for how long claims stay open, in days (0 = no closing time). */
  claimDays: [0, 1, 7, 30],
  /** Limits the contract enforces (kept here for the form's counters). */
  limits: { name: 60, description: 500, image: 300, issueBatch: 200 },

  links: {
    /** The site's own address: share cards and links on X point here. NEXT_PUBLIC_SITE_URL overrides it. */
    site: process.env.NEXT_PUBLIC_SITE_URL || "https://badges.example",
    montraTrade: "https://montramarkets.xyz",
    x: "",
    telegram: "",
  },
} as const;

/** Elysium mainnet (Kinetiq's Hyperliquid L2). */
export const ELYSIUM = {
  id: 99901,
  name: "Elysium",
  rpc: process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz",
  explorer: "https://elysium.kinetiq.xyz/explorer",
  multicall3: "0xcA11bde05977b3631167028862bE2a173976CA11" as `0x${string}`,
} as const;

/** Live once the badges contract is set. */
export const IS_LIVE = Boolean(SITE.addresses.badges);
