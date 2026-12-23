"use client";

import { useState, type ImgHTMLAttributes } from "react";
import { SkeletonBlock } from "./Skeleton";

export function LoadingImage({ src, className = "", onError, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [settled, setSettled] = useState<string>();
  const ready = settled === src;
  return <>{!ready && <SkeletonBlock shape="frame" />}
    <img {...props} src={src} className={className + " media-fade"} data-ready={ready}
      onLoad={() => setSettled(src)} onError={event => { setSettled(src); onError?.(event); }} /></>;
}
