/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { imageUrl } from "@/lib/badges";
import { RIBBON, STAR } from "./logo";

/** A badge's image, or the medal mark when there's no (usable) image. */
export function BadgeArt({ src, name, size = 96 }: { src: string; name: string; size?: number }) {
  const url = imageUrl(src);
  const [broken, setBroken] = useState(false);
  if (url && !broken)
    return (
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="flex-none rounded-full border border-line-2 bg-panel-2 object-cover"
        style={{ width: size, height: size }}
      />
    );
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label={name} className="flex-none">
      <circle cx="32" cy="32" r="31" fill="#0e1317" stroke="#243039" />
      <g transform="translate(10 6) scale(.69)">
        <path d={RIBBON} fill="#8AA4FF" />
        <circle cx="32" cy="40" r="17" fill="#F2C14E" />
        <path d={STAR} fill="#2A1D00" />
      </g>
    </svg>
  );
}
