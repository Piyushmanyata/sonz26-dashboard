export const fmtUSD = (n: number, signed = false) => {
  const sign = n > 0 ? "+" : (n < 0 ? "−" : "");
  const abs = Math.abs(Math.round(n));
  const formatted = abs.toLocaleString("en-US");
  return signed ? `${sign}$${formatted}` : `$${formatted}`;
};

export const fmtUSD2 = (n: number, signed = false) => {
  const sign = n > 0 ? "+" : (n < 0 ? "−" : "");
  const abs = Math.abs(n);
  return signed ? `${sign}$${abs.toFixed(2)}` : `$${abs.toFixed(2)}`;
};

export const fmtPct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`;
export const fmtPct1 = (n: number) => `${n.toFixed(1)}%`;

export const fmtPx = (n: number) => n.toFixed(3);
export const fmtTick = (n: number) => `${n.toFixed(0)}t`;

export const ukNow = (): { hh: string; mm: string; ss: string; minOfDay: number; date: string } => {
  // Approximate UK time using system locale set to Europe/London
  const d = new Date();
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
  const parts = fmt.formatToParts(d);
  const hh = parts.find(p => p.type === "hour")!.value;
  const mm = parts.find(p => p.type === "minute")!.value;
  const ss = parts.find(p => p.type === "second")!.value;
  const minOfDay = parseInt(hh, 10) * 60 + parseInt(mm, 10);
  const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" });
  return { hh, mm, ss, minOfDay, date: dateFmt.format(d) };
};
