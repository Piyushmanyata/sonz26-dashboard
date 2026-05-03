"use client";

import { useEffect, useState } from "react";
import { ukNow } from "@/lib/format";

interface Props {
  liveConfigured: boolean;
}

export function Header({ liveConfigured }: Props) {
  const [now, setNow] = useState(ukNow());

  useEffect(() => {
    const t = setInterval(() => setNow(ukNow()), 1000);
    return () => clearInterval(t);
  }, []);

  const inSession = now.minOfDay >= 7 * 60 + 30 && now.minOfDay <= 18 * 60;

  return (
    <header className="border-b border-ink-line/60">
      <div className="mx-auto max-w-[1400px] px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-8">
          {/* Wordmark */}
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl text-paper italic font-light tracking-tight">
              edge<span className="text-signal-amber">.</span>desk
            </span>
            <span className="text-[10px] uppercase tracking-[0.22em] text-paper-dim">
              SONZ26 · 3M SONIA · ICE LIFFE
            </span>
          </div>
        </div>

        <div className="flex items-center gap-10 text-[11px] font-mono text-paper-mute">
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[9px] uppercase tracking-widest text-paper-dim">UK time</span>
            <span className="text-paper text-base tabular-nums">
              {now.hh}<span className="text-paper-dim">:</span>{now.mm}<span className="text-paper-dim">:</span>{now.ss}
            </span>
          </div>

          <div className="flex flex-col items-end leading-tight">
            <span className="text-[9px] uppercase tracking-widest text-paper-dim">Session</span>
            <span className={inSession ? "text-signal-green" : "text-paper-dim"}>
              {inSession ? "OPEN" : "CLOSED"}
            </span>
          </div>

          <div className="flex flex-col items-end leading-tight">
            <span className="text-[9px] uppercase tracking-widest text-paper-dim">Live API</span>
            <span className={liveConfigured ? "text-signal-green" : "text-signal-amber"}>
              {liveConfigured ? "CONFIGURED" : "EMBEDDED ONLY"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
