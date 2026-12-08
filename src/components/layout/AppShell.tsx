"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  LayoutDashboard, ShoppingCart, Baby, Car, Shirt, Utensils, Tag, Bot, Truck, Handshake, FlaskConical,
  AlertTriangle, ClipboardList, ChevronDown, Store, Warehouse, Users, Megaphone, Gift,
  DollarSign, Sparkles, TrendingUp, PackageCheck, UserCheck, ArrowRightFromLine, BarChart3,
  Scale, Clock, Layers, SlidersHorizontal, Lightbulb, Boxes, Wallet,
  ClipboardCheck, Settings, History, CalendarRange, Filter, Lock, ShieldCheck,
  PenTool, BookOpen, Activity, Map as MapIcon, Radar, Presentation, Network, Menu,
} from "lucide-react";
import { DemoGuide } from "@/components/demo/DemoGuide";
import { DemoSwitch } from "@/components/demo/DemoSwitch";
import { useDemoMode } from "@/lib/demo/demo-mode";
// Patches window.fetch on import, before any page fetches: sample mode and capture.
import "@/lib/sample/fetch";
import { PACK_PERSONA, PACK_TITLE } from "@/lib/sample/config";
import { SampleSwitch } from "@/components/sample/SampleSwitch";

const categories = [
  { slug: "prams-strollers", label: "Prams & Strollers", icon: Baby },
  { slug: "car-seats", label: "Car Seats", icon: Car },
  { slug: "nappies-wipes", label: "Nappies & Wipes", icon: ShoppingCart },
  { slug: "clothing", label: "Clothing", icon: Shirt },
  { slug: "feeding", label: "Feeding", icon: Utensils },
];

const topBrands = [
  { name: "Huggies", slug: "Huggies" },
  { name: "Bugaboo", slug: "Bugaboo" },
  { name: "Uppababy", slug: "Uppababy" },
  { name: "Rascal + Friends", slug: "Rascal + Friends" },
  { name: "Maxi-Cosi", slug: "Maxi-Cosi" },
];


// Persona metadata as a lookup rather than parallel ternary chains. Adding the
// planning persona to the previous shape meant a fourth branch in each of three
// separate `a ? x : b ? y : z` chains plus a hand-written dropdown entry, which
// is four places to keep in sync for every future persona.
type PersonaMeta = {
    title: string;
    role: string;
    subtitle: string;
    color: string;
    home: string;
    /** Retailer brand shown in the sidebar header. Every persona is Baby Mart
     *  today, but this stays per-persona rather than collapsing to one global
     *  constant: the planning section has already been rebranded once and back
     *  again, and keeping the seam means the next time only this table changes. */
    brand: string;
    monogram: string;
};

const PERSONAS = {
  category: {
    title: "Category Intelligence",
    role: "Category Manager",
    subtitle: "Commercial & negotiation",
    color: "blue",
    home: "/dashboard",
    brand: "Baby Mart",
    monogram: "BM",
  },
} satisfies Record<string, PersonaMeta>;

type Persona = keyof typeof PERSONAS;

const PERSONA_ORDER = Object.keys(PERSONAS) as Persona[];

// Route prefix -> persona, so a deep link lands on the right sidebar.
//
// /assessment, /agent and /settings are DELIBERATELY absent: all three are
// reachable from more than one persona, so a prefix rule would pin them to the
// wrong one. They resolve via the `?persona=` override below instead.
const PERSONA_ROUTES: [string, Persona][] = [
];

/** Resolve the active persona for a path.
 *
 *  The `?persona=` query parameter wins over the prefix map. That override is
 *  load-bearing rather than cosmetic: the SPCS ingress CSP blocks Next's RSC
 *  prefetch, so every internal link is a full page reload and React state is
 *  discarded on navigation. Without the parameter, clicking "AI Assessment" from
 *  the planning sidebar would land on a page that resolved to the category
 *  persona and rebranded itself Baby Mart mid-journey.
 *
 *  Read from window.location rather than useSearchParams() on purpose:
 *  useSearchParams forces every page under this shell into a Suspense boundary
 *  at prerender time, and most of them are static. */
function resolvePersona(pathname: string): Persona {
  // A pack is one persona's app: nothing else to resolve to.
  if (PACK_PERSONA && PACK_PERSONA in PERSONAS) return PACK_PERSONA as Persona;
  if (typeof window !== "undefined") {
    const p = new URLSearchParams(window.location.search).get("persona");
    if (p && p in PERSONAS) return p as Persona;
  }
  return PERSONA_ROUTES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? PERSONA_ORDER[0];
}

// Tailwind cannot see dynamically built class names, so every variant a persona
// uses has to appear literally somewhere in the source.
const PERSONA_STYLES: Record<
  string,
  { navActive: string; chip: string; chipText: string; chipSub: string; chevron: string; menuActive: string }
> = {
  blue: {
    navActive: "bg-blue-50 text-blue-800 border-blue-600 font-medium",
    chip: "bg-blue-50 border-blue-200",
    chipText: "text-blue-700",
    chipSub: "text-blue-500",
    chevron: "text-blue-400",
    menuActive: "bg-blue-50",
  },
  emerald: {
    navActive: "bg-emerald-50 text-emerald-800 border-emerald-600 font-medium",
    chip: "bg-emerald-50 border-emerald-200",
    chipText: "text-emerald-700",
    chipSub: "text-emerald-500",
    chevron: "text-emerald-400",
    menuActive: "bg-emerald-50",
  },
  violet: {
    navActive: "bg-violet-50 text-violet-800 border-violet-600 font-medium",
    chip: "bg-violet-50 border-violet-200",
    chipText: "text-violet-700",
    chipSub: "text-violet-500",
    chevron: "text-violet-400",
    menuActive: "bg-violet-50",
  },
  amber: {
    navActive: "bg-amber-50 text-amber-800 border-amber-600 font-medium",
    chip: "bg-amber-50 border-amber-200",
    chipText: "text-amber-700",
    chipSub: "text-amber-500",
    chevron: "text-amber-400",
    menuActive: "bg-amber-50",
  },
  teal: {
    navActive: "bg-teal-50 text-teal-800 border-teal-600 font-medium",
    chip: "bg-teal-50 border-teal-200",
    chipText: "text-teal-700",
    chipSub: "text-teal-500",
    chevron: "text-teal-400",
    menuActive: "bg-teal-50",
  },
  rose: {
    navActive: "bg-rose-50 text-rose-800 border-rose-600 font-medium",
    chip: "bg-rose-50 border-rose-200",
    chipText: "text-rose-700",
    chipSub: "text-rose-500",
    chevron: "text-rose-400",
    menuActive: "bg-rose-50",
  },
};

// The sidebar monogram tile, per persona. Literal classes for the same reason as
// PERSONA_STYLES.
const MONOGRAM_TILE: Partial<Record<Persona, string>> = {
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-4 pt-4 pb-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
      {children}
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5 * 60 * 1000 } },
});

function NavItem({ href, icon: Icon, label, color }: { href: string; icon: any; label: string; color: string }) {
  const pathname = usePathname();
  // Compare against the path only. Some hrefs carry a ?persona= tag to keep a
  // shared route on the right sidebar, and usePathname never includes the query,
  // so matching the raw href would leave those items permanently unhighlighted.
  const path = href.split("?")[0];
  const isActive = pathname === path || (path !== "/" && pathname.startsWith(path + "/"));
  const activeClass = PERSONA_STYLES[color]?.navActive ?? PERSONA_STYLES.blue.navActive;
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 px-4 py-2 text-sm cursor-pointer border-r-2 ${
        isActive ? activeClass : "text-slate-600 border-transparent hover:bg-slate-50"
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </Link>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [persona, setPersona] = useState<Persona>(() => resolvePersona(pathname));
  const [showPersonaMenu, setShowPersonaMenu] = useState(false);
  // Phone width: the sidebar is a drawer behind a menu button.
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => setNavOpen(false), [pathname]);

  const meta = PERSONAS[persona];
  const demo = useDemoMode();
  const style = PERSONA_STYLES[meta.color];

  // The <title> lives in the root layout, which is server-rendered once and knows
  // nothing about the persona -- so every planning screen sat under a
  // browser tab reading "Baby Mart Retail Platform". Persona is resolved on the
  // client, so the tab has to be corrected here, where the branding already is.
  useEffect(() => {
    document.title = PACK_TITLE || `${meta.brand} — ${meta.title}`;
  }, [meta.brand, meta.title]);

  const switchPersona = (p: Persona) => {
    setPersona(p);
    setShowPersonaMenu(false);
    router.push(PERSONAS[p].home);
  };

  return (
    <QueryClientProvider client={queryClient}>
        <div className="flex h-screen overflow-hidden bg-slate-50">
          {/* Below md the sidebar slides in over the page; from md it sits beside it. */}
          {navOpen && <div className="fixed inset-0 z-30 bg-slate-900/30 md:hidden" onClick={() => setNavOpen(false)} aria-hidden />}
          <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform md:static md:translate-x-0 ${navOpen ? "translate-x-0" : "-translate-x-full"}`}>
            <div className="p-5 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    MONOGRAM_TILE[persona] ?? "bg-blue-700"
                  }`}
                >
                  <span className="text-white font-bold text-sm">{meta.monogram}</span>
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">{meta.brand}</div>
                  <div className="text-[10px] text-slate-500 font-medium">{PACK_TITLE || meta.title}</div>
                </div>
              </div>
            </div>
            <div className="p-3 border-b border-slate-100 relative">
              <button
                onClick={() => !PACK_PERSONA && setShowPersonaMenu(!showPersonaMenu)}
                className={`w-full px-3 py-2 rounded-md border flex items-center justify-between transition-all ${PACK_PERSONA ? "cursor-default" : "cursor-pointer"} ${style.chip}`}
              >
                <div>
                  <div className={`text-[10px] font-bold uppercase tracking-wide ${style.chipText}`}>
                    {meta.role}
                  </div>
                  <div className={`text-[9px] mt-0.5 ${style.chipSub}`}>{meta.subtitle}</div>
                </div>
                {!PACK_PERSONA && <ChevronDown className={`w-3.5 h-3.5 ${style.chevron}`} />}
              </button>
              {showPersonaMenu && (
                <div className="absolute top-full left-3 right-3 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-50 overflow-hidden">
                  {PERSONA_ORDER.map((p, i) => {
                    const pm = PERSONAS[p];
                    const ps = PERSONA_STYLES[pm.color];
                    return (
                      <button
                        key={p}
                        onClick={() => switchPersona(p)}
                        className={`w-full px-3 py-2.5 text-left hover:bg-slate-50 ${
                          i > 0 ? "border-t border-slate-100" : ""
                        } ${persona === p ? ps.menuActive : ""}`}
                      >
                        <div className={`text-[10px] font-bold uppercase ${ps.chipText}`}>{pm.role}</div>
                        <div className="text-[9px] text-slate-500">{pm.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <nav className="flex-1 py-3 overflow-y-auto">
              {persona === "category" && (
                <>
                  <NavItem href="/dashboard" icon={LayoutDashboard} label="Dashboard" color="blue" />
                  <SectionLabel>Categories</SectionLabel>
                  {categories.map((cat) => (
                    <NavItem key={cat.slug} href={`/category/${cat.slug}`} icon={cat.icon} label={cat.label} color="blue" />
                  ))}
                  <SectionLabel>Brands</SectionLabel>
                  {topBrands.map((brand) => (
                    <NavItem key={brand.slug} href={`/brand/${encodeURIComponent(brand.slug)}`} icon={Tag} label={brand.name} color="blue" />
                  ))}
                  <SectionLabel>AI Tools</SectionLabel>
                  <NavItem href="/meeting" icon={Handshake} label="Supplier Meeting" color="blue" />
                  <NavItem href="/agent" icon={Bot} label="Category Agent" color="blue" />
                  <SectionLabel>Vendor Economics</SectionLabel>
                  <NavItem href="/vendor/profitability" icon={DollarSign} label="Vendor Profitability" color="blue" />
                  <NavItem href="/vendor/scorecard" icon={Scale} label="Vendor Scorecard" color="blue" />
                  <NavItem href="/vendor/benchmarking" icon={BarChart3} label="Vendor Benchmarking" color="blue" />
                  <NavItem href="/settings" icon={Settings} label="Settings" color="blue" />
                </>
              )}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              {/* A pack shows which data it is on, and lets the reader switch. */}
              {PACK_PERSONA && <SampleSwitch />}
              {/* Demo mode: the presenter guide docks beside the page and follows
                  the talk track (/demo). Shown on every persona. */}
              <div className="flex items-center gap-2">
                <Presentation className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] text-slate-600">Demo mode</span>
                <span className="ml-auto"><DemoSwitch on={demo.on} onChange={demo.setOn} /></span>
              </div>
              <Link href={`/demo?persona=${persona}`} className={`block text-[11px] ${demo.on ? "font-medium text-slate-700" : "text-slate-500"} hover:underline`}>
                Demo talk tracks →
              </Link>
              <div className="text-[10px] text-slate-500">Powered by Snowflake</div>
            </div>
          </aside>
          {/* min-w-0: a flex child will not shrink below its content otherwise,
              so the demo guide's rail pushed wide pages under itself. */}
          <main className="flex-1 min-w-0 overflow-y-auto">
            <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5 md:hidden">
              <button type="button" onClick={() => setNavOpen(true)} aria-label="Open navigation"
                className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50">
                <Menu className="h-4 w-4" />
              </button>
              <span className="truncate text-sm font-semibold text-slate-900">{PACK_TITLE || `${meta.brand} · ${meta.title}`}</span>
            </div>
            {children}
          </main>
          <DemoGuide persona={persona} />
        </div>
    </QueryClientProvider>
  );
}
