"use client";

import { useEffect, useRef, useState } from "react";
import { PdfPages, PdfReader } from "@/features/listings/PdfReader";
import type { Card } from "@/features/listings/model";
import { apiUrl } from "@/lib/api";
import { price } from "@/lib/format";

export function NoteCard({ item }: { item: Card }) {
  const container = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [readerPage, setReaderPage] = useState<number>();
  const original = "/media/listings/" + item.id;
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
      {visible && <PdfPages src={preview} onOpen={setReaderPage} />}
    </div>
    <div className="note-details">
      <div className="note-heading"><h3>{item.title}</h3><strong>{item.priceMinor ? price(item.priceMinor) : "Free"}</strong></div>
      <p className="note-description" tabIndex={0}>{item.description}</p>
      <div className="note-actions">
        <button type="button" onClick={() => setReaderPage(1)}>Preview PDF</button>
        <a className="button secondary" href={apiUrl("/listings/" + item.id + "/attachment")} download>Download PDF</a>
      </div>
    </div>
    {readerPage !== undefined && <PdfReader src={original} initialPage={readerPage} name={item.title} close={() => setReaderPage(undefined)} />}
  </article>;
}
