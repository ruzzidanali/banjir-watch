"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** A slow-moving water line under the headline. Still for reduced motion. */
export default function Waterline() {
  const ref = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.to(".wave-a", { x: -200, duration: 9, ease: "none", repeat: -1 });
      gsap.to(".wave-b", { x: -200, duration: 14, ease: "none", repeat: -1 });
    },
    { scope: ref },
  );
  const wave = (y: number, a: number) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= 1000; x += 100) d += ` q 25 ${-a} 50 0 t 50 0`;
    return d;
  };
  return (
    <svg ref={ref} viewBox="0 0 800 40" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <path className="wave-b" d={wave(22, 6)} fill="none" stroke="#4cc3f0" strokeOpacity="0.25" strokeWidth="2" />
      <path className="wave-a" d={wave(18, 8)} fill="none" stroke="#4cc3f0" strokeOpacity="0.7" strokeWidth="2" />
    </svg>
  );
}
