"use client";

import { useEffect, useState } from "react";
import { siteHeaderClass } from "@/site";

/** La hauteur de l'en-tête du site, suivie quand il change de taille. */
export function useHeaderHeight(): number {
  const [height, setHeight] = useState(72);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(`.${siteHeaderClass}`);
    if (!header) return;
    const observer = new ResizeObserver(() => setHeight(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return height;
}
