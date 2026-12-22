// The Plug AI mark: the folded P from the PlugNet logo with a small star.
// color paints the P and the star; accent paints the P's folded lower piece.
export default function PlugAIMark({ size = 18, color = "#B9ABFF", accent = "#FFFFFF", accentOpacity = 1 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: "none" }}>
      <g transform="translate(0.5 5.5) scale(0.16)">
        <path d="M16 0H58.5A41.5 41.5 0 0 1 58.5 83H36V56H59.5A12.5 12.5 0 0 0 59.5 31L0 34Z" fill={color} />
        <path d="M0 73L36 41V83L0 115Z" fill={accent} opacity={accentOpacity} />
      </g>
      <path d="M12 1.5C12.7 8 16 11.3 22.5 12C16 12.7 12.7 16 12 22.5C11.3 16 8 12.7 1.5 12C8 11.3 11.3 8 12 1.5Z" transform="translate(14 -0.6) scale(0.42)" fill={color} />
    </svg>
  );
}
