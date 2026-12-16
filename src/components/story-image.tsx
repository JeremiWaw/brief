"use client";

import { useState } from "react";

/**
 * Hot-linked publisher image (https only, no proxy, no referrer). Reserves its box via aspect ratio so there is no
 * layout shift, and falls back to a typographic tile when missing or broken.
 */
export function StoryImage({
  src,
  label,
  ratio = "16/10",
  className = "",
  sizes,
}: {
  src: string | null;
  label: string;
  ratio?: string;
  className?: string;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const show = src && (src.startsWith("https://") || src.startsWith("/demo/")) && !failed;
  return (
    <div className={`relative overflow-hidden bg-surface-2 ${className}`} style={{ aspectRatio: ratio }}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary publisher hosts; intentionally not proxied
        <img
          src={src}
          alt=""
          sizes={sizes}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div aria-hidden className="absolute inset-0 flex items-end p-3">
          <span className="headline text-ink-3/70 text-lg leading-tight line-clamp-2">{label}</span>
        </div>
      )}
    </div>
  );
}
