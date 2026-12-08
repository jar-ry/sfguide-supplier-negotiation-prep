"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowRight, CheckCircle2, Loader2, Target, XCircle, ShieldCheck, ShieldAlert } from "lucide-react";
import { splitBlock, type BlockTag } from "@/lib/agent/answer";
import { Card, Pill, Banner } from "@/components/ui/kit";
import VegaChart, { chartTitle } from "./VegaChart";
import type { Turn, RunInfo } from "./useAgentRun";

// ─── The agents' answers as cards ─────────────────────────────────────────────
//
// The campaign-sentiment-health result order: the card from the fenced JSON
// block first, then the agent's charts, then its narrative. The badge says
// whether every figure in the answer matched a tool result (server-checked,
// logged in AI_RUN).

export type Evidence = { label: string; value: string };
export type Guardrail = { level: "BLOCK" | "CAUTION" | string; message: string };

export type RcaBlock = {
  headline: string; confidence: string; causal_chain?: string[]; key_evidence?: Evidence[];
  hypotheses?: { hypothesis: string; verdict: string; evidence: string }[];
  ruled_out?: string[]; impact?: string; actions?: { owner: string; action: string; scenario_prompt?: string | null; recovery_prompt?: string | null; sandbox_prompt?: string | null }[]; learning?: string;
};



export function RunBadge({ run }: { run?: RunInfo }) {
  if (!run || run.verified === null) return null;
  return run.verified
    ? <span title="Every number in the answer matched a figure a tool returned" className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"><ShieldCheck className="h-3 w-3" />figures verified</span>
    : <span title={run.unmatched.join(" · ")} className="inline-flex items-center gap-1 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700"><ShieldAlert className="h-3 w-3" />{run.unmatched.length} figure{run.unmatched.length === 1 ? "" : "s"} unverified</span>;
}

export function EvidenceGrid({ items }: { items?: Evidence[] }) {
  if (!items?.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
      {items.map((e, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-white p-2.5">
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900">{e.value}</div>
          <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{e.label}</div>
        </div>
      ))}
    </div>
  );
}

const CONF: Record<string, "green" | "amber" | "red"> = { High: "green", Medium: "amber", Low: "red" };
const VERDICT: Record<string, "red" | "slate" | "amber"> = { CONFIRMED: "red", RULED_OUT: "slate", INCONCLUSIVE: "amber" };

export function RcaBox({ rca, run }: { rca: RcaBlock; run?: RunInfo }) {
  // Each persona's demo stands alone: an action's hand-off button only shows
  // when it opens a page in the persona the answer is on.
  const section = (usePathname() ?? "").split("/")[1] ?? "";
  const handoff = (href: string) => href.split("/")[1] === section;
  const chain = rca.causal_chain ?? [];
  return (
    <div className="rounded-xl border border-amber-300 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-100 text-amber-700"><Target className="h-4 w-4" /></span>
        <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Root cause</span>
        <span className="ml-auto flex items-center gap-2"><RunBadge run={run} /><Pill tone={CONF[rca.confidence] ?? "amber"}>{rca.confidence} confidence</Pill></span>
      </div>
      <h2 className="mt-3 text-base font-semibold leading-snug text-slate-900">{rca.headline}</h2>
      {chain.length > 0 && (
        <div className="mt-4">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Causal chain</div>
          <div className="flex flex-wrap items-stretch gap-1.5">
            {chain.map((c, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <div className={`max-w-[230px] rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug ${i === chain.length - 1 ? "border-red-200 bg-red-50 text-red-900" : "border-slate-200 bg-white text-slate-700"}`}>
                  <span className="mr-1 font-semibold text-amber-700">{i + 1}</span>{c}
                </div>
                {i < chain.length - 1 && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4"><EvidenceGrid items={rca.key_evidence} /></div>
      {rca.hypotheses?.length ? (
        <div className="mt-4">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">What was tested</div>
          <table className="w-full text-[11px]">
            <tbody>
              {rca.hypotheses.map((h, i) => (
                <tr key={i} className="border-t border-slate-100 align-top">
                  <td className="py-1.5 pr-2 font-medium text-slate-800">{h.hypothesis}</td>
                  <td className="py-1.5 pr-2 text-slate-600">{h.evidence}</td>
                  <td className="py-1.5 text-right"><Pill tone={VERDICT[h.verdict] ?? "slate"}>{h.verdict.replace("_", " ").toLowerCase()}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Impact</div>
          <p className="text-xs leading-relaxed text-slate-700">{rca.impact}</p>
        </div>
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ruled out</div>
          <ul className="space-y-1">
            {rca.ruled_out?.map((r, i) => <li key={i} className="flex gap-1.5 text-[11px] text-slate-600"><XCircle className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />{r}</li>)}
          </ul>
        </div>
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Actions</div>
          <ul className="space-y-1">
            {rca.actions?.map((a, i) => (
              <li key={i} className="flex gap-1.5 text-[11px] text-slate-700">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                <span><span className="font-semibold">{a.owner}:</span> {a.action}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {rca.learning && <p className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-[11px] text-slate-700"><span className="font-semibold">Learning: </span>{rca.learning}</p>}
    </div>
  );
}

export const fmtN = (v: unknown) => (typeof v === "number" ? v.toLocaleString("en-AU", { maximumFractionDigits: 1 }) : "–");

const G_TONE: Record<string, string> = { BLOCK: "text-red-700", CAUTION: "text-amber-800", PASS: "text-emerald-700" };


/** The narrative, styled element by element: the app has no typography plugin. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-xs leading-relaxed text-slate-700">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        h1: ({ children }) => <h3 className="pt-2 text-[13px] font-semibold text-slate-900">{children}</h3>,
        h2: ({ children }) => <h3 className="pt-2 text-[13px] font-semibold text-slate-900">{children}</h3>,
        h3: ({ children }) => <h4 className="pt-1.5 text-xs font-semibold text-slate-900">{children}</h4>,
        p: ({ children }) => <p>{children}</p>,
        ul: ({ children }) => <ul className="list-disc space-y-1 pl-4">{children}</ul>,
        ol: ({ children }) => <ol className="list-decimal space-y-1 pl-4">{children}</ol>,
        strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
        blockquote: ({ children }) => <blockquote className="border-l-2 border-amber-300 pl-3 italic text-slate-600">{children}</blockquote>,
        table: ({ children }) => <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full border-collapse text-[11px]">{children}</table></div>,
        thead: ({ children }) => <thead className="border-b border-slate-200 bg-slate-50">{children}</thead>,
        th: ({ children }) => <th className="px-2.5 py-1.5 text-left font-semibold text-slate-600">{children}</th>,
        td: ({ children }) => <td className="border-t border-slate-100 px-2.5 py-1.5 align-top">{children}</td>,
      }}>{text}</ReactMarkdown>
    </div>
  );
}

/** Block card, charts, narrative: one answer, in that order. */
export function AgentAnswer({ t, tag, card }: { t: Turn; tag: BlockTag; card?: (block: unknown) => React.ReactNode }) {
  const s = splitBlock(t.text, tag);
  const narrative = s.block || s.pending || s.error ? s.after : s.before;
  const working = !t.done && !s.block;
  return (
    <div className="space-y-4">
      {s.block ? (
        card ? card(s.block) : tag === "rca" ? <RcaBox rca={s.block as RcaBlock} run={t.run} />
          : null
      ) : working ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900">
          <Loader2 className="h-4 w-4 animate-spin" />
          {s.pending ? "Writing the answer…" : t.steps.length ? "Gathering evidence. The answer will appear here." : t.status ?? "Planning the next steps"}
        </div>
      ) : null}
      {s.error && <Banner tone="error">{s.error}</Banner>}
      {t.error && <Banner tone="error">{t.error}</Banner>}
      {t.done && !s.block && !t.error && t.text && <Banner tone="warn">The agent answered without its summary card; its full answer is below.</Banner>}
      {t.charts.length > 0 && (
        <div className={`grid gap-4 ${t.charts.length > 1 ? "xl:grid-cols-2" : ""}`}>
          {t.charts.map((c, k) => (
            <Card key={k} title={chartTitle(c) ?? `Chart ${k + 1}`} subtitle="Drawn by the agent from its tool results">
              <VegaChart spec={c} />
            </Card>
          ))}
        </div>
      )}
      {narrative.trim() && (
        <Card title="The agent's reasoning" subtitle={t.run?.verified === false ? `Unmatched: ${t.run.unmatched.slice(0, 6).join(" · ")}` : undefined}>
          <Markdown text={narrative} />
        </Card>
      )}
    </div>
  );
}
