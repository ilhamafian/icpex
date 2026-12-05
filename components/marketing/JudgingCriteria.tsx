import { LiquidGlass } from "@/components/ui/liquid-glass";

const GLASS_CLASS =
  "shadow-[0_10px_40px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.45)]";
const GLASS_STYLE = { backgroundColor: "rgb(14 32 56 / 0.82)" };

function splitInHalf<T>(items: readonly T[]) {
  const midpoint = Math.ceil(items.length / 2);
  return [items.slice(0, midpoint), items.slice(midpoint)];
}

function CriteriaCard({ title, items }: { title: string; items: readonly string[] }) {
  const columns = splitInHalf(items);

  return (
    <LiquidGlass
      tint={0}
      radius={28}
      className={GLASS_CLASS}
      style={GLASS_STYLE}
      contentClassName="px-6 py-8 sm:px-10 sm:py-9"
    >
      <h2 className="text-center text-sm font-bold tracking-[0.14em] text-[#e8b84a] uppercase">
        {title}
      </h2>
      <div className="mt-6 grid gap-x-14 gap-y-2.5 sm:grid-cols-2">
        {columns.map((column) => (
          <ul
            key={column[0]}
            className="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-white/90 sm:text-base"
          >
            {column.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ))}
      </div>
    </LiquidGlass>
  );
}

export function JudgingCriteriaPage({
  title,
  panels,
}: {
  title: string;
  panels: readonly { title: string; items: readonly string[] }[];
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:py-16">
      <p className="text-center text-xs font-semibold tracking-[0.16em] text-[#e8b84a] uppercase">
        Judging criteria
      </p>
      <h1 className="mt-3 text-center text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      <div className="mx-auto mt-4 h-px max-w-5xl bg-[#e8b84a]" />
      <div className="mt-10 flex flex-col gap-5">
        {panels.map((panel) => (
          <CriteriaCard key={panel.title} title={panel.title} items={panel.items} />
        ))}
      </div>
    </div>
  );
}
