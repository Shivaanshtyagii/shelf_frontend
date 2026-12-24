import { useEffect, useRef } from "react";
import { featureTip } from "./buddyTips";

const controls = "a[href], button, input, select, textarea, summary, [role=button], [role=tab], [role=option], [role=link]";

export function useBuddyGuide(active: boolean) {
  const guide = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !guide.current || typeof window.matchMedia !== "function") return;
    const node = guide.current;
    const bubble = node.querySelector("span")!;
    const media = window.matchMedia("screen and (min-width: 64rem) and (min-height: 26rem) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let dismissed: Element | null = null;
    let target: Element | null = null;
    let x = 0, y = 0;
    let obstacles: { box: DOMRect; action: boolean }[] = [];

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      obstacles = [];
      bubble.textContent = "";
      node.removeAttribute("style");
      node.removeAttribute("data-follow");
    }

    function draw() {
      frame = 0;
      const hit = document.elementFromPoint(x, y);
      if (!hit || hit.closest(".buddy-slot, dialog") || document.hidden) return reset();
      const next = hit.closest(controls) ?? hit.closest("label")?.control ?? hit.closest(".note-card, .market-card, .note-document .reader-page");
      if (next && next === dismissed) return;
      dismissed = null;
      if (next !== target || !obstacles.length) {
        target = next;
        bubble.textContent = target ? featureTip(target) ?? "" : "";
        obstacles = Array.from(document.querySelectorAll(`:is(${controls}):not(.note-page)`), el => ({
          box: el.getBoundingClientRect(),
          action: el.matches("a, button, summary, [role=button]") && !el.closest('[aria-label="Sample study sheets"]'),
        })).filter(({ box }) => box.width && box.bottom > 0 && box.top < innerHeight);
      }
      if (!node.hasAttribute("data-follow")) node.dataset.follow = "";
      const size = node.offsetWidth;
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const fits = (left: number, top: number, w: number, h: number, actionsOnly = false) =>
        left >= 6 && top >= 6 && left + w <= width - 6 && top + h <= height - 6 &&
        !obstacles.some(({ box: b, action }) => (!actionsOnly || action) && b.left < left + w && b.right > left && b.top < top + h && b.bottom > top);

      const positions = [12, 24, 34, 42, 52].flatMap(gap => [
        [x + 14, y + gap], [x + 14, y - size - gap],
        [x - size - 14, y + gap], [x - size - 14, y - size - gap],
      ]);
      const [left, top] = positions.find(([l, t]) => fits(l, t, size, size)) ??
        positions.find(([l, t]) => fits(l, t, size, size, true)) ??
        positions.find(([l, t]) => l >= 6 && t >= 6 && l + size <= width - 6 && t + size <= height - 6)!;
      node.style.transform = `translate3d(${left}px,${top}px,0)`;
      if (!bubble.textContent) return;

      const w = bubble.offsetWidth, h = bubble.offsetHeight;
      const beside = left > x ? left + size + 6 : left - w - 6;
      const centered = Math.max(6, Math.min(width - w - 6, left + (size - w) / 2));
      const above = top - h - 6, below = top + size + 6;
      const options = [
        [beside, top + (size - h) / 2],
        [centered, top > y ? below : above],
        [beside, top > y ? above : below],
        [left > x ? x - w - 14 : x + 14, top],
        [left > x ? x - w - 14 : x + 14, below],
        [left > x ? x - w - 14 : x + 14, above],
      ];
      for (const offset of [24, 64, 108, 160]) {
        options.push([beside, top + offset], [beside, top - offset],
          [left + size + offset, top], [left - w - offset, top]);
      }
      const placeTip = (actionsOnly: boolean) => options.find(([l, t]) =>
        (x < l || x > l + w || y < t || y > t + h) && fits(l, t, w, h, actionsOnly));
      const spot = placeTip(false) ?? placeTip(true);
      bubble.style.visibility = spot ? "visible" : "hidden";
      if (spot) bubble.style.transform = `translate(${spot[0] - left}px,${spot[1] - top}px)`;
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch" || !media.matches || document.hidden) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        dismissed = target;
        reset();
      }
    }
    function scroll() {
      if (!node.hasAttribute("data-follow")) return;
      obstacles = [];
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function sync() {
      reset();
      window.removeEventListener("pointermove", move);
      if (media.matches) window.addEventListener("pointermove", move, { passive: true });
    }
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    document.addEventListener("scroll", scroll, true);
    document.addEventListener("keydown", escape);
    document.documentElement.addEventListener("mouseleave", reset);
    return () => {
      reset();
      media.removeEventListener("change", sync);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("keydown", escape);
      document.documentElement.removeEventListener("mouseleave", reset);
    };
  }, [active]);
  return guide;
}
