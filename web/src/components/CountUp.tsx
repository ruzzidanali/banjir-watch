"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** A whole number that counts up from zero once. */
export default function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const o = { v: 0 };
      gsap.to(o, {
        v: value,
        duration: 0.9,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = String(Math.round(o.v));
        },
        onComplete: () => {
          el.textContent = String(value);
        },
      });
    },
    { dependencies: [value] },
  );
  return (
    <span ref={ref} className={`num ${className ?? ""}`}>
      {value}
    </span>
  );
}
