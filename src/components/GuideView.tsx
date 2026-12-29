import { useI18n } from '../i18n/I18nContext';

export function GuideView() {
  const { messages } = useI18n();
  const guide = messages.guide;

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0C0F]">
      <div className="max-w-4xl mx-auto px-5 sm:px-6 py-8 sm:py-10 space-y-12">
        <div className="space-y-1.5 border-b border-[#2E323C] pb-6">
          <h1 className="font-display text-4xl font-bold tracking-tight text-[#F4F3EF]">
            {guide.heading}
          </h1>
          <p className="text-sm text-[#9296A1]">
            {guide.subtitle}
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {guide.controlsHeading}
          </h2>
          <div className="border-y border-[#2E323C] divide-y divide-[#2E323C] text-sm">
            {guide.controls.map((item) => (
              <div key={item.keys} className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-3.5">
                <span className="font-mono-tabular text-xs sm:text-[13px] text-[#F4F3EF] font-bold">
                  {item.keys}
                </span>
                <span className="sm:col-span-2 text-[#9296A1]">{item.desc}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {guide.enemiesHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 border-t border-[#2E323C] pt-6">
            {guide.enemies.map((enemy) => (
              <div key={enemy.name} className="border-l-2 border-l-[#FF633D]/70 pl-4 space-y-1.5">
                <h3 className="font-display text-xl font-bold text-[#F4F3EF]">{enemy.name}</h3>
                <div className="text-xs font-mono-tabular text-[#E8C15D]">{enemy.signal}</div>
                <p className="text-sm text-[#9296A1] leading-relaxed">{enemy.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {guide.campaignHeading}
          </h2>
          <ul className="space-y-3 text-sm text-[#9296A1] leading-relaxed list-disc pl-5 marker:text-[#FF633D]">
            {guide.campaignBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 border-t border-[#2E323C] pt-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F4F3EF]">
            {guide.extraHeading}
          </h2>
          <ul className="space-y-3 text-sm text-[#9296A1] leading-relaxed list-disc pl-5 marker:text-[#FF633D]">
            {guide.extraBullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
