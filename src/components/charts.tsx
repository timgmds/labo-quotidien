"use client";

import { useId, useState } from "react";

/**
 * Graphiques maison en SVG : une seule série, couleur --series-1, barres fines à
 * extrémité arrondie posées sur une ligne de base, grille discrète, info-bulle au survol.
 */

type Datum = { label: string; value: number; detail?: string };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => n <= x) ?? 10;
  return step * pow;
}

function fmt(v: number, unit: string) {
  const s = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: unit === "€" ? 0 : 1 }).format(v);
  return unit ? `${s} ${unit}` : s;
}

export function ColumnChart({
  data,
  unit = "",
  target,
  targetLabel = "Objectif",
  height = 180,
  ariaLabel,
}: {
  data: Datum[];
  unit?: string;
  target?: number;
  targetLabel?: string;
  height?: number;
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 640;
  const H = height;
  const pad = { l: 40, r: 12, t: 14, b: 26 };
  const max = niceMax(Math.max(target ?? 0, ...data.map((d) => d.value)) * 1.05);
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const slot = data.length ? plotW / data.length : plotW;
  const barW = Math.min(24, Math.max(4, slot * 0.6));
  const y = (v: number) => pad.t + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / 10));

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-labelledby={id}>
        <title id={id}>{ariaLabel}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--faint)" className="tabular">
              {fmt(t, "")}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + slot * i + (slot - barW) / 2;
          const top = y(d.value);
          const h = Math.max(0, pad.t + plotH - top);
          const r = Math.min(4, h, barW / 2);
          const path = h > 0 ? `M${x},${pad.t + plotH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${pad.t + plotH} Z` : "";
          return (
            <g key={d.label + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + slot * i} y={pad.t} width={slot} height={plotH} fill="transparent" />
              {path && <path d={path} fill="var(--series-1)" opacity={hover === null || hover === i ? 1 : 0.45} />}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--faint)">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + plotH} y2={pad.t + plotH} stroke="var(--border-strong)" strokeWidth={1} />
        {target !== undefined && target > 0 && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} stroke="var(--text)" strokeWidth={1.5} strokeDasharray="0" opacity={0.55} />
            <text x={W - pad.r} y={y(target) - 5} textAnchor="end" fontSize={11} fill="var(--muted)">
              {targetLabel} · {fmt(target, unit)}
            </text>
          </g>
        )}
      </svg>
      {hover !== null && data[hover] && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs shadow-sm"
          style={{ left: `${((pad.l + slot * hover + slot / 2) / W) * 100}%` }}
        >
          <div className="font-medium">{data[hover].label}</div>
          <div className="tabular text-muted">{fmt(data[hover].value, unit)}</div>
          {data[hover].detail && <div className="text-faint">{data[hover].detail}</div>}
        </div>
      )}
    </div>
  );
}

/** Entonnoir : barres horizontales ordonnées, rampe bleue du clair au foncé. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...steps.map((s) => s.value));
  const ramp = ["var(--funnel-1)", "var(--funnel-2)", "var(--funnel-3)", "var(--funnel-4)"];
  return (
    <div className="space-y-2.5 [--funnel-1:#86b6ef] [--funnel-2:#3987e5] [--funnel-3:#256abf] [--funnel-4:#184f95] dark:[--funnel-1:#184f95] dark:[--funnel-2:#256abf] dark:[--funnel-3:#3987e5] dark:[--funnel-4:#86b6ef]">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].value : null;
        const conv = prev ? s.value / prev : null;
        return (
          <div key={s.label} className="grid grid-cols-[96px_1fr_auto] items-center gap-3 text-sm" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <div className="text-muted">{s.label}</div>
            <div className="h-5">
              <div
                className="h-full rounded-r-[4px] transition-opacity"
                style={{ width: `${Math.max(s.value ? 1.5 : 0, (s.value / max) * 100)}%`, background: ramp[i % ramp.length], opacity: hover === null || hover === i ? 1 : 0.5 }}
                title={`${s.label} : ${s.value}`}
              />
            </div>
            <div className="w-28 text-right tabular">
              <span className="font-semibold">{s.value}</span>
              {conv !== null && <span className="ml-1.5 text-xs text-faint">{prev ? `${(Math.round(conv * 1000) / 10).toLocaleString("fr-FR")} %` : "—"}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
