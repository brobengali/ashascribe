import { ReactNode } from "react";
import { ArrowRight, Stethoscope } from "lucide-react";

export type PublicRoute = "/" | "/workflow" | "/clinical-record" | "/faqs";

interface SiteLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: { path: PublicRoute; label: string }[] = [
  { path: "/", label: "Home" },
  { path: "/workflow", label: "Workflow" },
  { path: "/clinical-record", label: "Clinical Record" },
  { path: "/faqs", label: "FAQs" },
];

export function SiteLayout({ currentPath, onNavigate, children }: SiteLayoutProps) {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#F8F9FA] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F8F9FA]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              AshaScribe
            </span>
          </a>

          <nav aria-label="Main" className="hidden items-center gap-6 text-sm font-medium md:flex">
            {NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`border-b-2 py-1 transition ${
                    active
                      ? "border-[#0F766E] font-semibold text-slate-900"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <a
            href="/app"
            onClick={(e) => handleLinkClick(e, "/app")}
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] sm:text-sm"
          >
            <span>Open Voice Logger</span>
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        {/* Mobile Secondary Page Nav */}
        <div className="flex gap-2 overflow-x-auto border-t border-slate-200/70 px-4 py-2 md:hidden">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0F766E] text-white"
                    : "bg-white text-slate-700 border border-slate-200"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-950 pt-14 text-slate-200">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex flex-col justify-between gap-8 border-b border-slate-800 pb-10 sm:flex-row sm:items-end">
            <div>
              <div className="flex items-center gap-2 text-teal-400">
                <Stethoscope className="h-5 w-5" />
                <span className="font-mono text-xs uppercase tracking-wider">
                  AshaScribe
                </span>
              </div>
              <p className="mt-3 max-w-sm text-xl font-medium tracking-tight text-white sm:text-2xl">
                Voice-first RCH registers for frontline health workers.
              </p>
            </div>

            <nav aria-label="Footer" className="flex flex-wrap gap-6 text-sm text-slate-400">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className="hover:text-white"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="/app"
                onClick={(e) => handleLinkClick(e, "/app")}
                className="font-semibold text-teal-400 hover:text-teal-300"
              >
                Open App →
              </a>
            </nav>
          </div>

          <div className="overflow-hidden py-6">
            <p className="select-none text-center text-[clamp(3.25rem,14vw,9.5rem)] font-bold leading-none tracking-[-0.05em] text-white/10">
              AshaScribe
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 py-5 font-mono text-xs text-slate-500">
            <span>AshaScribe · Public Health Utility</span>
            <a href="#top" className="hover:text-white">
              Back to top
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
