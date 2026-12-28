import Link from 'next/link';
import {
  SHILAJIT_USAGE_HREF,
  shilajitBeforeYouStart,
  shilajitBeforeYouStartCallout,
  shilajitEmergencyCare,
  shilajitMedicalClearance,
  shilajitMedicalClearanceIntro,
  shilajitMenTable,
  shilajitStopAndSeeDoctor,
  shilajitWomenTable,
  type UsageTable,
} from '@/lib/shilajit-usage';

function UsageTableBlock({ table }: { table: UsageTable }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#eadaad]">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="bg-[#dfceae]/30 px-4 py-3 text-left font-bold text-[#1a1a1a]">
          {table.caption}
        </caption>
        <thead>
          <tr className="bg-[#541d2b] text-[#dfceae]">
            {table.headers.map((header) => (
              <th key={header} scope="col" className="px-4 py-3 text-xs font-bold uppercase tracking-wider">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className={rowIndex % 2 === 0 ? 'bg-white' : 'bg-[#fbf7f1]'}>
              {row.map((cell, cellIndex) => (
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row" className="px-4 py-3 align-top font-bold text-[#1a1a1a] border-t border-[#eadaad]/70">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex} className="px-4 py-3 align-top text-gray-700 border-t border-[#eadaad]/70">
                    {cell}
                  </td>
                )
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ShilajitUsageGuide({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-8 text-gray-700 text-sm sm:text-base leading-relaxed">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#541d2b] mb-1">
          HOW TO USE SHILAJIT
        </p>
        <h3 className="text-xl sm:text-2xl font-heading font-bold text-[#1a1a1a]">
          Aftabi Shilajit usage guide for men and women
        </h3>
        <p className="text-xs text-gray-500 mt-1">Dec 27, 2026 · @Tumanza</p>
      </div>

      <section className="space-y-3">
        <h4 className="text-lg font-heading font-bold text-[#1a1a1a]">Before you start</h4>
        {shilajitBeforeYouStart.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
        <aside className="rounded-xl border-l-4 border-[#541d2b] bg-[#fbf7f1] p-4">
          <p className="font-bold text-[#541d2b] mb-1">{shilajitBeforeYouStartCallout.title}</p>
          <p className="text-sm">{shilajitBeforeYouStartCallout.text}</p>
        </aside>
      </section>

      {!compact && (
        <>
          <section className="space-y-4">
            <UsageTableBlock table={shilajitMenTable} />
            <UsageTableBlock table={shilajitWomenTable} />
          </section>

          <section className="space-y-3">
            <h4 className="text-lg font-heading font-bold text-[#1a1a1a]">Who needs medical clearance</h4>
            <p>{shilajitMedicalClearanceIntro}</p>
            <ul className="list-disc pl-6 space-y-1.5">
              {shilajitMedicalClearance.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-xl border border-[#b95871]/40 bg-[#b95871]/5 p-5">
            <h4 className="text-lg font-heading font-bold text-[#1a1a1a]">
              When to stop and get medical help
            </h4>
            <p>{shilajitStopAndSeeDoctor}</p>
            <p className="font-semibold text-[#541d2b]">{shilajitEmergencyCare}</p>
          </section>
        </>
      )}

      <div className="pt-2 flex flex-wrap items-center gap-4">
        <Link
          href={SHILAJIT_USAGE_HREF}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#541d2b] bg-[#dfceae]/30 hover:bg-[#dfceae]/60 px-4 py-2.5 rounded-xl border border-[#eadaad] transition-colors"
        >
          Read the full usage guide <span aria-hidden="true">&rarr;</span>
        </Link>
        <p className="text-xs text-gray-500">
          For general education only, not medical advice. Consult a qualified healthcare professional before use.
        </p>
      </div>
    </div>
  );
}
