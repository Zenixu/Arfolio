"use client";

import { useMemo, useState } from "react";
import type { Project } from "@arufolio/data";
import { ProjectCard, Stagger, StaggerItem } from "@arufolio/ui";

const CATEGORY_LABEL: Record<string, string> = {
  application: "Aplikasi",
  automation: "Otomasi",
  saas: "SaaS",
  experiment: "Eksperimen",
  bot: "Bot",
};

/**
 * Grid karya dengan filter kategori. Semua proyek tetap dirender
 * server-side (filter awal "Semua"), chip hanya menyaring di klien.
 */
export function WorkGrid({ projects }: { projects: Project[] }) {
  const [active, setActive] = useState<string>("all");

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [...counts.entries()];
  }, [projects]);

  const visible =
    active === "all" ? projects : projects.filter((p) => p.category === active);

  return (
    <div>
      <div
        role="tablist"
        aria-label="Filter kategori proyek"
        className="mb-8 flex flex-wrap items-center gap-2"
      >
        <FilterChip
          label="Semua"
          count={projects.length}
          active={active === "all"}
          onClick={() => setActive("all")}
        />
        {categories.map(([cat, count]) => (
          <FilterChip
            key={cat}
            label={CATEGORY_LABEL[cat] ?? cat}
            count={count}
            active={active === cat}
            onClick={() => setActive(cat)}
          />
        ))}
      </div>

      <Stagger key={active} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((p) => (
          <StaggerItem key={p.slug} className="h-full">
            <ProjectCard project={p} index={projects.indexOf(p)} />
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={
        active
          ? "rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 py-2 font-mono text-[0.7rem] font-semibold tracking-[0.08em] text-[var(--bg)] transition-colors"
          : "rounded-full border border-[var(--border-strong)] px-4 py-2 font-mono text-[0.7rem] tracking-[0.08em] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text)]"
      }
    >
      {label} <span className="opacity-60">{count}</span>
    </button>
  );
}
