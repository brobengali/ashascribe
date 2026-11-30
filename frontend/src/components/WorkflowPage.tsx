import { ArrowRight, Check, Mic, X } from "lucide-react";

interface WorkflowPageProps {
  onLaunchApp: () => void;
}

export function WorkflowPage({ onLaunchApp }: WorkflowPageProps) {
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-20 pt-12 sm:px-6 sm:pt-16">
      <header className="max-w-2xl">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#6D28D9]">
          How AshaScribe works
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#191a23] sm:text-5xl">
          Four steps from spoken note to RCH register
        </h1>
      </header>

      {/* Studojo-style 4 Example Mockup Cards */}
      <ol className="mt-10 grid gap-6 md:grid-cols-2">
        {/* Step 1: Voice Call / Dictation Example */}
        <li className="stu-card flex flex-col justify-between overflow-hidden rounded-[22px] p-5">
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-[#EDE9FE] font-mono text-sm font-bold text-[#6D28D9]">
              1
            </span>
            <h2 className="mt-3 text-xl font-bold text-[#191a23]">
              Speak naturally in your language
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Dictate via Wispr Flow or the browser mic in Hinglish, Kanglish, or
              Marathi-English—even with mid-sentence corrections.
            </p>
          </div>

          <figure className="stu-stage-dots relative -mx-5 -mb-5 mt-5 border-t-[1.5px] border-[#191a23] px-4 pb-5 pt-11">
            <figcaption className="absolute left-4 top-3 rounded-full border border-[#6D28D9]/30 bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#6D28D9]">
              Example
            </figcaption>
            <div className="stu-card rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-[#191a23]">Wispr Flow Dictation</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  Live
                </span>
              </div>
              <p className="mt-2.5 rounded-xl bg-[#f7f8fa] p-2.5 text-slate-800">
                "Sunita Devi, 6th month,{" "}
                <span className="font-bold text-[#6D28D9]">nahi 7th month</span>{" "}
                ANC visit, BP thoda high tha 140 by 90, iron tablets de diye hain."
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="rounded-full border border-[#191a23]/20 bg-white px-2.5 py-0.5 font-semibold">
                  Sunita Devi
                </span>
                <span className="rounded-full border border-[#6D28D9]/30 bg-violet-50 px-2.5 py-0.5 font-semibold text-[#6D28D9]">
                  7th month
                </span>
                <span className="rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 font-semibold text-red-800">
                  BP 140/90
                </span>
              </div>
            </div>
          </figure>
        </li>

        {/* Step 2: Structured RCH Fields Example */}
        <li className="stu-card flex flex-col justify-between overflow-hidden rounded-[22px] p-5">
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-[#EDE9FE] font-mono text-sm font-bold text-[#6D28D9]">
              2
            </span>
            <h2 className="mt-3 text-xl font-bold text-[#191a23]">
              Extracts 7 English RCH fields
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Translates regional speech into clean RCH/ANMOL English fields and
              reads back a spoken confirmation at 0.92x speed.
            </p>
          </div>

          <figure className="stu-stage-dots relative -mx-5 -mb-5 mt-5 border-t-[1.5px] border-[#191a23] px-4 pb-5 pt-11">
            <figcaption className="absolute left-4 top-3 rounded-full border border-[#6D28D9]/30 bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#6D28D9]">
              Example
            </figcaption>
            <div className="stu-card rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-[#191a23]">Extracted Record</span>
                <span className="font-mono text-[11px] text-slate-500">
                  7 / 7 fields
                </span>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-slate-700">
                <li className="flex justify-between">
                  <span className="font-semibold">Beneficiary</span>
                  <span>Sunita Devi (ANC · 7th month)</span>
                </li>
                <li className="flex justify-between">
                  <span className="font-semibold">Vitals</span>
                  <span>BP 140/90 mmHg</span>
                </li>
                <li className="flex justify-between">
                  <span className="font-semibold">Interventions</span>
                  <span>IFA tablets; PHC referral</span>
                </li>
              </ul>
            </div>
          </figure>
        </li>

        {/* Step 3: Risk Triage + Speak a Fix */}
        <li className="stu-card flex flex-col justify-between overflow-hidden rounded-[22px] p-5">
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-[#EDE9FE] font-mono text-sm font-bold text-[#6D28D9]">
              3
            </span>
            <h2 className="mt-3 text-xl font-bold text-[#191a23]">
              Flags high-risk danger signs
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Deterministic safety-net rules catch BP ≥ 140/90, newborn fever,
              or poor feeding and let you patch any field with "Speak a Fix".
            </p>
          </div>

          <figure className="stu-stage-dots relative -mx-5 -mb-5 mt-5 border-t-[1.5px] border-[#191a23] px-4 pb-5 pt-11">
            <figcaption className="absolute left-4 top-3 rounded-full border border-[#6D28D9]/30 bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#6D28D9]">
              Example
            </figcaption>
            <div className="stu-card rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#191a23]">Baby of Lakshmi · 12d</span>
                <span className="rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-800">
                  HIGH RISK
                </span>
              </div>
              <p className="mt-1.5 text-slate-600">
                Newborn fever danger sign; poor feeding → Urgent PHC Doctor
                WhatsApp summary ready.
              </p>
              <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-200 bg-[#f7f8fa] px-2.5 py-1.5">
                <span className="text-[11px] text-slate-600">
                  Speak a Fix: "BP 130 by 80 hai"
                </span>
                <span className="rounded-full bg-[#191a23] px-2 py-0.5 text-[10px] font-bold text-white">
                  Patched
                </span>
              </div>
            </div>
          </figure>
        </li>

        {/* Step 4: Offline Sync & RCH Export */}
        <li className="stu-card flex flex-col justify-between overflow-hidden rounded-[22px] p-5">
          <div>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#191a23] bg-[#EDE9FE] font-mono text-sm font-bold text-[#6D28D9]">
              4
            </span>
            <h2 className="mt-3 text-xl font-bold text-[#191a23]">
              Queues offline &amp; exports RCH CSV
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Works in zero-connectivity villages via localStorage queueing and
              flushes automatically into SQLite for one-click CSV export.
            </p>
          </div>

          <figure className="stu-stage-dots relative -mx-5 -mb-5 mt-5 border-t-[1.5px] border-[#191a23] px-4 pb-5 pt-11">
            <figcaption className="absolute left-4 top-3 rounded-full border border-[#6D28D9]/30 bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#6D28D9]">
              Example
            </figcaption>
            <div className="stu-card rounded-2xl p-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-bold text-[#191a23]">Sync &amp; Register</span>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  Pending Sync (1) → Synced
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-slate-600">ashascribe_rch_register.csv</span>
                <span className="rounded-full border border-[#191a23] bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white">
                  Export CSV
                </span>
              </div>
            </div>
          </figure>
        </li>
      </ol>

      {/* Studojo-style "vs" Comparison Section */}
      <section className="mt-20">
        <h2 className="max-w-2xl text-3xl font-bold leading-tight tracking-[-0.03em] text-[#191a23] sm:text-4xl">
          <span className="block text-slate-500">Paper registers slow down care.</span>
          <span>
            With AshaScribe, it takes{" "}
            <span className="bg-gradient-to-b from-transparent via-[#EDE9FE] to-[#EDE9FE] px-1 text-[#6D28D9]">
              one voice note.
            </span>
          </span>
        </h2>

        <div className="mt-10 grid items-center gap-4 lg:grid-cols-11">
          <div className="stu-card-muted rounded-[22px] p-6 lg:col-span-5">
            <h3 className="text-xl font-bold text-slate-700">
              Typing English forms manually
            </h3>
            <ul className="mt-5 space-y-3.5 text-sm text-slate-700 sm:text-base">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-400 bg-slate-200 text-slate-600">
                  <X className="h-3.5 w-3.5" />
                </span>
                <span>Copying 15 home visits from notebooks late at night.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-400 bg-slate-200 text-slate-600">
                  <X className="h-3.5 w-3.5" />
                </span>
                <span>English-only dropdowns create friction during field visits.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-400 bg-slate-200 text-slate-600">
                  <X className="h-3.5 w-3.5" />
                </span>
                <span>High-risk BP or newborn danger signs stay buried on paper.</span>
              </li>
            </ul>
          </div>

          <div className="flex justify-center lg:col-span-1">
            <span className="stu-card flex h-12 w-12 items-center justify-center rounded-full font-bold text-[#191a23]">
              vs
            </span>
          </div>

          <div className="stu-card-purple rounded-[22px] p-6 lg:col-span-5">
            <h3 className="text-xl font-bold text-[#191a23]">
              Logging by voice with AshaScribe
            </h3>
            <ul className="mt-5 space-y-3.5 text-sm text-[#191a23] sm:text-base">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#191a23] bg-[#6D28D9] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>Speak Hinglish, Kanglish, or Marathi-English right at the doorstep.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#191a23] bg-[#6D28D9] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>Automatic self-correction &amp; single-field voice patches.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#191a23] bg-[#6D28D9] text-white">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <span>Instant High-Risk triage + 1-tap WhatsApp PHC Doctor alert.</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={onLaunchApp}
            className="stu-btn-primary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold"
          >
            <Mic className="h-4 w-4" />
            <span>Open Voice Logger</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
