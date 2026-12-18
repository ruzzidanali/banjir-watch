/** A river gauge staff with the water line across it. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0e1c27" />
      <rect x="13" y="5" width="6" height="22" rx="1.5" fill="#e6eef3" />
      <path d="M13 9h3M13 13h4.5M13 17h3M13 21h4.5" stroke="#08121a" strokeWidth="1.6" />
      <path d="M3 19c3-2.4 6-2.4 9 0s6 2.4 9 0 6-2.4 8 0V27a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#4cc3f0" opacity="0.92" />
    </svg>
  );
}
