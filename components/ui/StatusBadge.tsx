interface Props {
  status: "ACTIVE" | "PRIMED" | "DORMANT" | "DEAD_ZONE";
}

export function StatusBadge({ status }: Props) {
  const map = {
    ACTIVE:    { label: "Active",    color: "text-signal-green", dot: "bg-signal-green" },
    PRIMED:    { label: "Primed",    color: "text-signal-amber", dot: "bg-signal-amber" },
    DORMANT:   { label: "Dormant",   color: "text-paper-dim",    dot: "bg-paper-dim" },
    DEAD_ZONE: { label: "Dead zone", color: "text-signal-red",   dot: "bg-signal-red" },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] ${s.color}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === "ACTIVE" ? "dot-pulse" : ""}`} />
      {s.label}
    </span>
  );
}
