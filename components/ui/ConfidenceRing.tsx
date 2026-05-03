interface Props {
  score: number;       // 0..100
  size?: number;
  thickness?: number;
  label?: string;
}

export function ConfidenceRing({ score, size = 72, thickness = 4, label }: Props) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, score));
  const offset = circumference * (1 - safe / 100);

  // Color graduates from amber → green based on score
  const color = score >= 80 ? "#7d9b6a" : score >= 60 ? "#c9a957" : "#b8615b";

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke="#1c1c1f" strokeWidth={thickness}
        />
        <circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth={thickness}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 800ms cubic-bezier(0.2, 0.8, 0.2, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-[15px] font-medium text-paper tabular-nums">{Math.round(score)}</span>
        {label && <span className="text-[8px] uppercase tracking-widest text-paper-dim mt-0.5">{label}</span>}
      </div>
    </div>
  );
}
