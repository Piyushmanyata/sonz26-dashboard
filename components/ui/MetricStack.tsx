interface Props {
  label: string;
  value: string;
  sub?: string;
  align?: "left" | "right";
  size?: "sm" | "md" | "lg";
  tone?: "default" | "positive" | "negative" | "amber";
}

export function MetricStack({ label, value, sub, align = "left", size = "md", tone = "default" }: Props) {
  const sizes = {
    sm: "text-base",
    md: "text-xl",
    lg: "text-3xl",
  };
  const tones = {
    default:  "text-paper",
    positive: "text-signal-green",
    negative: "text-signal-red",
    amber:    "text-signal-amber",
  };

  return (
    <div className={`flex flex-col gap-0.5 ${align === "right" ? "items-end" : "items-start"}`}>
      <span className="text-[10px] uppercase tracking-[0.16em] text-paper-dim">{label}</span>
      <span className={`font-mono ${sizes[size]} font-medium ${tones[tone]} tabular-nums`}>{value}</span>
      {sub && <span className="text-[10px] text-paper-dim font-mono">{sub}</span>}
    </div>
  );
}
