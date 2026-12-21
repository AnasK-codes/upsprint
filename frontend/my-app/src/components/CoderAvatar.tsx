"use client";

import Image from "next/image";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

function avatarSource(url?: string | null) {
  if (!url) return;
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\")) return { src: url, unoptimized: false };
  try {
    const source = new URL(url);
    if (!["https:", "http:"].includes(source.protocol)) return;
    // Only the known Google avatar host goes through the server optimizer.
    const optimized = source.protocol === "https:" && source.hostname === "lh3.googleusercontent.com" && !source.port;
    return { src: source.href, unoptimized: !optimized };
  } catch {
    return undefined;
  }
}

export function CoderAvatar({ name, url, className, size = 32 }: {
  name: string;
  url?: string | null;
  className?: string;
  size?: number;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  const image = avatarSource(url);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]).join("").toUpperCase();
  return (
    <Avatar aria-hidden="true" className={className}>
      {image && image.src !== failedSource ? (
        <Image {...image} alt="" width={size} height={size} className="size-full object-cover"
          referrerPolicy="no-referrer" onError={() => setFailedSource(image.src)} />
      ) : <AvatarFallback>{initials || "?"}</AvatarFallback>}
    </Avatar>
  );
}
