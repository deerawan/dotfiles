type Point = { x: number; y: number };

const toPath = (points: Point[]) =>
  points.map(({ x, y }, i) => `${i ? "L" : "M"}${x},${y}`).join(" ");

export function PowerChart({ standard, adjusted }: { standard: Point[]; adjusted: Point[] }) {
  return (
    <figure>
      <ul>
        <li>
          <svg width="24" height="8" aria-hidden="true">
            <line x2="24" y1="4" y2="4" stroke="#D07346" strokeWidth="2" />
          </svg>
          Standard
        </li>
        <li>
          <svg width="24" height="8" aria-hidden="true">
            <line x2="24" y1="4" y2="4" stroke="#7554B6" strokeWidth="2" strokeDasharray="6 4" />
          </svg>
          Adjusted
        </li>
      </ul>
      <svg viewBox="0 0 400 200" role="img" aria-label="Power by effect size, standard and adjusted">
        <path d={toPath(standard)} fill="none" stroke="#D07346" strokeWidth="2" />
        <path d={toPath(adjusted)} fill="none" stroke="#7554B6" strokeWidth="2" strokeDasharray="6 4" />
      </svg>
    </figure>
  );
}
