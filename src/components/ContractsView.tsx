import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { RecipeSummary } from '../fracture/audio';
import {
  EVOLUTION_CANDIDATES,
  PACKAGE_CONTRACTS,
  type ContractStatus,
  type PackageContract,
} from '../fracture/contractsData';
import { getLocalizedContractText, getLocalizedEceText } from '../fracture/i18n';
import { useI18n } from '../i18n/I18nContext';

interface ContractsViewProps {
  recipeSummaries: RecipeSummary[];
}

type FilterId = 'all' | 'active' | 'planned' | 'blocked';

const STATUS_LABELS: Record<ContractStatus, string> = {
  integrated: 'integrated',
  partial: 'partial',
  planned: 'planned',
  'not-applicable': 'not-applicable',
  blocked: 'blocked',
  unknown: 'unknown',
};

function statusColor(status: ContractStatus): string {
  switch (status) {
    case 'integrated':
      return 'text-[#3DDC97]';
    case 'partial':
      return 'text-[#E8C15D]';
    case 'blocked':
      return 'text-[#FF4D6D]';
    default:
      return 'text-[#9296A1]';
  }
}

export function ContractsView({ recipeSummaries }: ContractsViewProps) {
  const { locale, messages, fmt } = useI18n();
  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('core');

  const counts = useMemo(() => {
    const active = PACKAGE_CONTRACTS.filter((c) => c.status === 'integrated' || c.status === 'partial').length;
    const planned = PACKAGE_CONTRACTS.filter((c) => c.status === 'planned').length;
    const blocked = PACKAGE_CONTRACTS.filter((c) => c.status === 'blocked').length;
    const published = PACKAGE_CONTRACTS.filter((c) => c.npmStatus === 'published').length;
    return { active, planned, blocked, published, total: PACKAGE_CONTRACTS.length };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PACKAGE_CONTRACTS.filter((c) => {
      if (filter === 'active' && c.status !== 'integrated' && c.status !== 'partial') return false;
      if (filter === 'planned' && c.status !== 'planned') return false;
      if (filter === 'blocked' && c.status !== 'blocked') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.legacyName.toLowerCase().includes(q) ||
        c.apisUsedHere.some((a) => a.toLowerCase().includes(q)) ||
        c.plannedApis.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [filter, query]);

  const selected: PackageContract =
    PACKAGE_CONTRACTS.find((c) => c.id === selectedId) ?? PACKAGE_CONTRACTS[0];
  const selectedLoc = getLocalizedContractText(selected.id, locale);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0F]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 py-8 sm:py-10 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#2E323C] pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-4xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.contracts.heading}
            </h1>
            <p className="text-sm text-[#9296A1] max-w-2xl">
              {messages.contracts.subtitle}
            </p>
          </div>
          <div className="grid grid-cols-4 gap-5 sm:gap-6 text-xs font-mono-tabular">
            <div>
              <div className="text-[#9296A1]">{messages.contracts.inNpm}</div>
              <div className="text-lg font-bold text-[#F4F3EF]">{counts.published}/{counts.total}</div>
            </div>
            <div>
              <div className="text-[#9296A1]">{messages.contracts.activeWeb}</div>
              <div className="text-lg font-bold text-[#3DDC97]">{counts.active}</div>
            </div>
            <div>
              <div className="text-[#9296A1]">{messages.contracts.planned}</div>
              <div className="text-lg font-bold text-[#9296A1]">{counts.planned}</div>
            </div>
            <div>
              <div className="text-[#9296A1]">{messages.contracts.blocked404}</div>
              <div className="text-lg font-bold text-[#FF4D6D]">{counts.blocked}</div>
            </div>
          </div>
        </div>

        {/* Filtros y búsqueda */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#17191F] border border-[#2E323C]">
            {[
              { id: 'all', label: fmt(messages.contracts.filterAll, { count: counts.total }) },
              { id: 'active', label: fmt(messages.contracts.filterActive, { count: counts.active }) },
              { id: 'planned', label: fmt(messages.contracts.filterPlanned, { count: counts.planned }) },
              { id: 'blocked', label: fmt(messages.contracts.filterBlocked, { count: counts.blocked }) },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(tab.id as FilterId)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer fracture-focus ${
                    active
                      ? 'bg-[#FF633D] text-[#0B0C0F] font-semibold'
                      : 'text-[#9296A1] hover:text-[#F4F3EF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#9296A1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={messages.contracts.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 bg-[#17191F] border border-[#2E323C] text-xs text-[#F4F3EF] placeholder:text-[#9296A1] focus:outline-none focus:border-[#FF633D]"
            />
          </div>
        </div>

        {/* Tabla + detalle */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 border border-[#2E323C] bg-[#17191F]/60 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#2E323C] text-xs text-[#9296A1]">
                  <th className="py-3 px-4 font-medium">{messages.contracts.colPackage}</th>
                  <th className="py-3 px-3 font-medium">{messages.contracts.colVersion}</th>
                  <th className="py-3 px-3 font-medium">{messages.contracts.colStatus}</th>
                  <th className="py-3 px-4 font-medium">{messages.contracts.colPhase}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E323C] text-xs">
                {filtered.map((c) => {
                  const active = c.id === selected.id;
                  return (
                    <tr
                      key={c.id}
                      tabIndex={0}
                      aria-selected={active}
                      onClick={() => setSelectedId(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedId(c.id);
                        }
                      }}
                      className={`cursor-pointer transition-colors fracture-focus ${
                        active
                          ? 'bg-[#22252D] border-l-2 border-l-[#FF633D]'
                          : 'hover:bg-[#22252D]/50 border-l-2 border-l-transparent'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-tabular font-bold text-[#F4F3EF]">{c.name}</div>
                        <div className="text-[11px] text-[#9296A1]">
                          {fmt(messages.contracts.formerly, { name: c.legacyName })}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-[#9296A1] whitespace-nowrap">
                        {c.npmStatus === '404'
                          ? 'HTTP 404'
                          : getLocalizedContractText(c.id, locale)?.version ?? c.version}
                      </td>
                      <td className={`py-3 px-3 font-mono-tabular font-bold whitespace-nowrap ${statusColor(c.status)}`}>
                        {STATUS_LABELS[c.status]}
                      </td>
                      <td className="py-3 px-4 text-[#9296A1] whitespace-nowrap">{c.phase}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-[#9296A1]">
                      {messages.contracts.noMatches}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <aside className="lg:col-span-5 border border-[#2E323C] border-t-2 border-t-[#FF633D] bg-[#17191F] p-6 space-y-5">
            <div className="space-y-1.5 border-b border-[#2E323C] pb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#9296A1]">
                <span className={`${statusColor(selected.status)} font-bold`}>{selected.status}</span>
                <span>·</span>
                <span>
                  {selected.npmStatus === '404'
                    ? 'HTTP 404 npm'
                    : `npm ${selectedLoc?.version ?? selected.version}`}
                </span>
                <span>·</span>
                <span>{selected.phase}</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F4F3EF] break-all">
                {selected.name}
              </h2>
              <p className="text-xs text-[#9296A1]">
                {fmt(messages.contracts.previousName, { name: selected.legacyName })}
              </p>
            </div>

            <p className="text-sm text-[#9296A1] leading-relaxed">{selectedLoc?.note ?? selected.note}</p>

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="text-[#9296A1] mb-1">{messages.contracts.consumer}</div>
                <div className="font-mono-tabular text-[#F4F3EF]">{selectedLoc?.owner ?? selected.consumer}</div>
              </div>
              <div>
                <div className="text-[#9296A1] mb-1">{messages.contracts.verifiedExports}</div>
                <div className="font-mono-tabular text-[#F4F3EF]">
                  {(selectedLoc?.exports ?? selected.exports).join(' · ')}
                </div>
              </div>
              <div>
                <div className="text-[#9296A1] mb-1">{messages.contracts.depsLabel}</div>
                <div className="font-mono-tabular text-[#9296A1]">
                  {selected.dependencies.length > 0
                    ? selected.dependencies.join(', ')
                    : messages.contracts.noDeps}
                  {' · '}
                  {selected.peerDependencies.length > 0
                    ? `peers: ${selected.peerDependencies.join(', ')}`
                    : messages.contracts.noPeers}
                </div>
              </div>
              {selected.apisUsedHere.length > 0 && (
                <div>
                  <div className="text-[#3DDC97] font-semibold mb-1">{messages.contracts.apisNow}</div>
                  <div className="font-mono-tabular text-[#F4F3EF] leading-relaxed">
                    {selected.apisUsedHere.join(', ')}
                  </div>
                </div>
              )}
              <div>
                <div className="text-[#9296A1] mb-1">{messages.contracts.apisPlanned}</div>
                <div className="text-[#9296A1] leading-relaxed">
                  {(selectedLoc?.plannedApis ?? selected.plannedApis).join(' · ')}
                </div>
              </div>
              <div>
                <div className="text-[#9296A1] mb-1">{messages.contracts.testsImpact}</div>
                <div className="text-[#9296A1]">
                  <span className="font-mono-tabular text-[#F4F3EF]">{selected.testsRequired}</span>
                  {' · '}
                  {selectedLoc?.impact ?? selected.impact}
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Manifiesto de recetas */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
              {messages.contracts.recipesHeading}
            </h2>
            <span className="text-xs font-mono-tabular text-[#9296A1]">
              validateRecipe() · computeRecipeHash()
            </span>
          </div>
          <div className="border-y border-[#2E323C] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#2E323C] text-[#9296A1]">
                  <th className="py-2.5 px-4 font-medium">{messages.contracts.colRecipe}</th>
                  <th className="py-2.5 px-4 font-medium">{messages.contracts.colCategory}</th>
                  <th className="py-2.5 px-4 font-medium">{messages.contracts.colHash}</th>
                  <th className="py-2.5 px-4 font-medium">{messages.contracts.colValidation}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E323C] font-mono-tabular">
                {recipeSummaries.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-4 text-[#F4F3EF]">{r.name}</td>
                    <td className="py-2.5 px-4 text-[#9296A1]">{r.category}</td>
                    <td className="py-2.5 px-4 text-[#9296A1]">{r.hash}</td>
                    <td className={`py-2.5 px-4 font-bold ${r.valid ? 'text-[#3DDC97]' : 'text-[#FF4D6D]'}`}>
                      {r.valid ? messages.contracts.valid : messages.contracts.warnings}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Candidatos ECE */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {messages.contracts.eceHeading}
          </h2>
          <div className="border-y border-[#2E323C] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#2E323C] text-[#9296A1]">
                  <th className="py-3 px-4 font-medium">{messages.contracts.colId}</th>
                  <th className="py-3 px-4 font-medium">{messages.contracts.colCapability}</th>
                  <th className="py-3 px-4 font-medium">{messages.contracts.colStatus}</th>
                  <th className="py-3 px-4 font-medium">{messages.contracts.colEvidenceProposal}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E323C]">
                {EVOLUTION_CANDIDATES.map((ece) => {
                  const eceLoc = getLocalizedEceText(ece.id, locale);
                  return (
                    <tr key={ece.id}>
                      <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#F4F3EF] whitespace-nowrap align-top">
                        {ece.id}
                      </td>
                      <td className="py-3.5 px-4 align-top min-w-[220px]">
                        <div className="text-[#F4F3EF] font-medium">{eceLoc?.title ?? ece.title}</div>
                        <div className="text-[11px] font-mono-tabular text-[#9296A1] mt-0.5">
                          {ece.packageName} · {ece.phase}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular whitespace-nowrap align-top text-[#E8C15D] font-bold">
                        {eceLoc?.status ?? ece.status}
                      </td>
                      <td className="py-3.5 px-4 text-[#9296A1] leading-relaxed align-top">
                        <div>{eceLoc?.evidence ?? ece.evidence}</div>
                        <div className="text-[#9296A1] mt-1">{eceLoc?.proposal ?? ece.proposal}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
