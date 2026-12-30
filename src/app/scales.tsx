/** Терези: мале коло (працівник) важить стільки ж, скільки великий квадрат (роботодавець). */
export function Scales() {
  return (
    <svg className="scales" viewBox="0 0 400 320" aria-hidden="true">
      <path className="scales__ink" d="M200 78 236 300H164Z" />
      <rect className="scales__ink" x="110" y="300" width="180" height="12" />
      <g className="scales__beam">
        <rect className="scales__ink" x="60" y="72" width="280" height="12" />
        <g className="scales__side scales__side--worker">
          <path className="scales__line" d="M66 78V190" />
          <circle className="scales__worker" cx="66" cy="216" r="28" />
        </g>
        <g className="scales__side scales__side--employer">
          <path className="scales__line" d="M334 78V130" />
          <rect className="scales__employer" x="278" y="130" width="112" height="112" />
        </g>
      </g>
      <circle className="scales__pivot" cx="200" cy="78" r="22" />
    </svg>
  );
}
