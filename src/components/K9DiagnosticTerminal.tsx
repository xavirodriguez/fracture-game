import React from 'react';
import { getMessages } from '../fracture/i18n';
import type { FractureLocale } from '../fracture/i18n';
import type { FinalGateChoice } from '../fracture/types';

interface K9DiagnosticTerminalProps {
  locale: FractureLocale;
  finalGateChoice: FinalGateChoice | null;
}

export const K9DiagnosticTerminal: React.FC<K9DiagnosticTerminalProps> = ({
  locale,
  finalGateChoice,
}) => {
  const t = getMessages(locale).narrative.k9Terminal;
  const rows = [
    { label: t.uptimeLabel, value: t.uptimeVal },
    { label: t.filtersLabel, value: t.filtersVal },
    { label: t.priorCloseLabel, value: t.priorCloseVal },
    { label: t.currentSealLabel, value: t.currentSealVal },
    {
      label: t.statusLabel,
      value: finalGateChoice === 'seal' ? t.statusSealed : t.statusOpen,
      highlight: finalGateChoice === 'seal' ? 'text-[#FF4D6D]' : 'text-[#22D3EE]',
    },
  ];

  return (
    <div className="border border-[#2C2F3A] bg-[#0E1117] p-3 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#232630] pb-1.5">
        <span className="text-[11px] font-bold text-[#22D3EE]">{t.heading}</span>
        <span className="text-[11px] text-[#9296A1]">{t.unitLine}</span>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-2 border-b border-[#1A1D24] pb-1">
            <dt className="text-[#9296A1]">{row.label}</dt>
            <dd className={`font-mono-tabular font-bold text-right ${row.highlight ?? 'text-[#F4F3EF]'}`}>
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
