import type { Metadata } from "next";
import { projects, lab } from "@arufolio/data";
import { SectionHeading, CountUp } from "@arufolio/ui";
import { WorkGrid } from "./WorkGrid";

export const metadata: Metadata = {
  title: "Karya",
  description:
    "Portofolio aruthtale: aplikasi, platform, dan alat yang dibangun Ibnu Hambal Al Bantani Rch. Tiap proyek mencantumkan peran, stack, dan hasilnya.",
  alternates: { canonical: "/work" },
};

export default function WorkPage() {
  const techCount = new Set(projects.flatMap((p) => p.tags)).size;

  return (
    <section className="section container">
      <SectionHeading
        as="h1"
        index="01"
        eyebrow="Portofolio"
        title={<>Karya <span className="text-[var(--accent)]">aruthtale</span></>}
        description="Aplikasi, platform, dan alat yang sudah selesai. Tiap baris mencantumkan peran, stack, dan hasil yang bisa diperiksa."
        className="mb-8"
      />

      {/* Ringkasan angka */}
      <div className="mb-8 grid grid-cols-2 gap-x-8 gap-y-6 border-y border-[var(--border)] py-6 sm:grid-cols-4">
        <div>
          <dd className="font-mono text-[clamp(1.6rem,3vw,2.2rem)] font-medium leading-none tracking-tight">
            <CountUp to={projects.length} />
          </dd>
          <dt className="mono-label mt-2.5">Proyek</dt>
        </div>
        <div>
          <dd className="font-mono text-[clamp(1.6rem,3vw,2.2rem)] font-medium leading-none tracking-tight">
            <CountUp to={techCount} />
          </dd>
          <dt className="mono-label mt-2.5">Teknologi</dt>
        </div>
        <div>
          <dd className="font-mono text-[clamp(1.6rem,3vw,2.2rem)] font-medium leading-none tracking-tight">
            <CountUp to={lab.length} />
          </dd>
          <dt className="mono-label mt-2.5">Eksperimen</dt>
        </div>
        <div>
          <dd className="font-mono text-[clamp(1.6rem,3vw,2.2rem)] font-medium leading-none tracking-tight">
            <CountUp to={projects.filter((p) => p.featured).length} />
          </dd>
          <dt className="mono-label mt-2.5">Unggulan</dt>
        </div>
      </div>

      <WorkGrid projects={projects} />
    </section>
  );
}
