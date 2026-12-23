"use client";

import { useEffect, useRef, useState } from "react";
import { SkeletonBlock } from "@/ui/Skeleton";
import { PdfPages, PdfReader } from "@/features/listings/PdfReader";
import type { Card } from "@/features/listings/model";
import { NoteDownload } from "./NoteDownload";
import Link from "next/link";
import { price } from "@/lib/format";

export function NoteCard({ item, owned }: { item: Card; owned: boolean }) {
  const container = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [readerPage, setReaderPage] = useState<number>();
  const original = "/media/listings/" + item.id;
  const free = item.priceMinor === 0;
  const preview = original + "?preview=" + (item.scope === "EXPLORE" ? "explore" : "campus");

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  return <article ref={container} className="listing-card note-card">
    <div className="note-preview">
      {!visible && <><div className="note-frame"><SkeletonBlock shape="frame" /></div><div className="note-pager" /></>}
      {visible && <PdfPages src={preview} onOpen={setReaderPage} />}
    </div>
    <div className="note-details">
      <div className="note-heading"><h3><Link href={`/notes/${item.id}`}>{item.title}</Link></h3><strong>{item.priceMinor ? price(item.priceMinor) : "Free"}</strong></div>
      <div className="note-description" tabIndex={0}>
        {item.customMaterialType && <p className="listing-extra">{item.customMaterialType}</p>}
        <p>{item.description}</p>
      </div>
      <div className="note-actions">
        <button type="button" onClick={() => setReaderPage(1)}>View PDF</button>
        {(free || owned) && <NoteDownload id={item.id} title={item.title}/>}
      </div>
    </div>
    {readerPage !== undefined && <PdfReader src={original + (item.priceMinor > 0 ? "?preview=reader" : "?preview=full")}
      initialPage={readerPage} name={item.title} close={() => setReaderPage(undefined)} />}
  </article>;
}
