import Link from "next/link";

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <section className="tile tile-parchment">
      <div className="container-text">
        <p className="eyebrow text-action">{eyebrow}</p>
        <h1 className="hero-display mt-4 max-w-[760px] text-ink">{title}</h1>
        <span
          aria-hidden="true"
          className="mt-5 block h-px w-14 bg-[#C99700]/70"
        />
        <p className="mt-4 text-sm text-[#5F6B76]">Cập nhật: {updated}</p>
        <p className="mt-6 max-w-[720px] text-[17px] leading-[1.65] text-ink-soft">
          {intro}
        </p>

        <div className="mt-10 space-y-8 rounded-card border border-[#C99700]/30 bg-white p-6 sm:p-8">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em]">
                {section.title}
              </h2>
              {section.paragraphs?.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mt-3 text-[15px] leading-[1.7] text-ink-soft"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-3 space-y-2 text-[15px] leading-[1.7] text-ink-soft">
                  {section.bullets.map((bullet) => (
                    <li key={bullet} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-action" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <p className="mt-6 text-sm text-[#5F6B76]">
          Cần hỗ trợ?{" "}
          <a
            href="mailto:hotro@vemydinh.vn"
            className="font-semibold text-action underline-offset-4 hover:underline"
          >
            hotro@vemydinh.vn
          </a>
          {" · "}
          <Link
            href="/#ho-tro"
            className="text-action underline-offset-4 hover:underline"
          >
            Câu hỏi thường gặp
          </Link>
        </p>
      </div>
    </section>
  );
}
