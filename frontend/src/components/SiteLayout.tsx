import { ReactNode } from "react";
import { Mic, Smartphone, Stethoscope } from "lucide-react";

export type PublicRoute = "/" | "/workflow" | "/clinical-record" | "/faqs";

interface SiteLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: { path: PublicRoute; label: string }[] = [
  { path: "/", label: "Home" },
  { path: "/workflow", label: "How it works" },
  { path: "/clinical-record", label: "Clinical record" },
  { path: "/faqs", label: "FAQs" },
];

export function SiteLayout({ currentPath, onNavigate, children }: SiteLayoutProps) {
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div id="top" className="stu-canvas flex min-h-screen flex-col text-[#191a23]">
      <header className="sticky top-0 z-30 border-b border-[#191a23]/10 bg-[#f7f8fa]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="flex items-center gap-2"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border-[1.5px] border-[#191a23] bg-[#6D28D9] text-white shadow-[2px_2px_0_#191a23]">
              <Stethoscope className="h-4 w-4" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#191a23]">
              ashascribe
            </span>
          </a>

          <nav aria-label="Main" className="hidden items-center gap-2 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "border-[1.5px] border-[#191a23] bg-white text-[#191a23] shadow-[2px_2px_0_#191a23]"
                      : "text-slate-600 hover:bg-white/70 hover:text-[#191a23]"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/app/rx"
              onClick={(e) => handleLinkClick(e, "/app/rx")}
              className="hidden items-center gap-1.5 rounded-full border-[1.5px] border-[#0F766E] bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-teal-100 sm:inline-flex"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              <span>Doctor Side</span>
            </a>

            <a
              href="/rx"
              onClick={(e) => handleLinkClick(e, "/rx")}
              className="hidden items-center gap-1.5 rounded-full border-[1.5px] border-emerald-700 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 sm:inline-flex"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Patient Side</span>
            </a>

            <a
              href="/app/record"
              onClick={(e) => handleLinkClick(e, "/app/record")}
              className="stu-btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold sm:text-sm"
            >
              <Mic className="h-3.5 w-3.5 text-[#6D28D9]" />
              <span>ASHA Logger</span>
            </a>
          </div>
        </div>

        {/* Mobile route strip */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#191a23]/10 px-4 py-2 md:hidden">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "border-[1.5px] border-[#191a23] bg-[#6D28D9] text-white shadow-[1.5px_1.5px_0_#191a23]"
                    : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t-[1.5px] border-[#191a23] bg-white">
        <div className="mx-auto max-w-[1120px] px-4 py-12 sm:px-6">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <a
                href="/"
                onClick={(e) => handleLinkClick(e, "/")}
                className="inline-flex items-center gap-2"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border-[1.5px] border-[#191a23] bg-[#6D28D9] text-white shadow-[2px_2px_0_#191a23]">
                  <Stethoscope className="h-4 w-4" />
                </span>
                <span className="text-lg font-extrabold tracking-tight">ashascribe</span>
              </a>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
                Voice-first maternal, newborn, and immunization register logger
                built for Indian ASHA workers.
              </p>
            </div>

            <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Product
                </h2>
                <ul className="mt-3 space-y-2 text-sm font-semibold">
                  <li>
                    <a
                      href="/workflow"
                      onClick={(e) => handleLinkClick(e, "/workflow")}
                      className="hover:text-[#6D28D9]"
                    >
                      How it works
                    </a>
                  </li>
                  <li>
                    <a
                      href="/clinical-record"
                      onClick={(e) => handleLinkClick(e, "/clinical-record")}
                      className="hover:text-[#6D28D9]"
                    >
                      Clinical record
                    </a>
                  </li>
                  <li>
                    <a
                      href="/faqs"
                      onClick={(e) => handleLinkClick(e, "/faqs")}
                      className="hover:text-[#6D28D9]"
                    >
                      Questions
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Workspace
                </h2>
                <ul className="mt-3 space-y-2 text-sm font-semibold">
                  <li>
                    <a
                      href="/app/record"
                      onClick={(e) => handleLinkClick(e, "/app/record")}
                      className="hover:text-[#6D28D9]"
                    >
                      Voice Logger
                    </a>
                  </li>
                  <li>
                    <a
                      href="/app/register"
                      onClick={(e) => handleLinkClick(e, "/app/register")}
                      className="hover:text-[#6D28D9]"
                    >
                      RCH Register
                    </a>
                  </li>
                  <li>
                    <a
                      href="/app/followups"
                      onClick={(e) => handleLinkClick(e, "/app/followups")}
                      className="hover:text-[#6D28D9]"
                    >
                      Follow-up Checklist
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Standards
                </h2>
                <ul className="mt-3 space-y-2 text-sm text-slate-600">
                  <li>RCH / ANMOL CSV</li>
                  <li>HBNC Danger Triage</li>
                  <li>Offline Local Queue</li>
                </ul>
              </div>
            </nav>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500">
            <span>AshaScribe · Frontline Public Health Utility</span>
            <a href="#top" className="font-semibold text-[#191a23] hover:text-[#6D28D9]">
              Back to top ↑
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
