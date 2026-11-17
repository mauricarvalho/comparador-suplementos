/** Símbolo 2 do canvas: o pote mostrando o que tem dentro (parte cheia = proteína). */
export function Logo({ size = 28, dark = false }: { size?: number; dark?: boolean }) {
  const a = dark ? "#2BB3BF" : "#0E7C86", b = dark ? "#8EDDE4" : "#2BB3BF";
  return (
    <svg role="img" aria-label="Rótulo Real" width={size} height={size} viewBox="0 0 80 80">
      <rect x="20" y="10" width="40" height="12" rx="4" fill={a} />
      <rect x="14" y="24" width="52" height="46" rx="10" fill="none" stroke={a} strokeWidth="7" />
      <rect x="21" y="44" width="38" height="19" rx="5" fill={a} />
      <rect x="21" y="34" width="38" height="7" rx="3" fill={b} />
    </svg>
  );
}
