import type { Metadata } from "next";
import { Fraunces, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { sites, nav, websiteSchema, personSchema, socialSameAs } from "@arufolio/config";
import {
  Navbar, Footer, CursorDot, JsonLd, WisteriaPetals,
  GitHub, Instagram, Mail, WhatsApp, waLink,
} from "@arufolio/ui";
import { rchibnu } from "@arufolio/data";
import "./globals.css";

/**
 * Tipografi Afterglow:
 * — Fraunces        : display serif lembut (introspektif, bukan tegas)
 * — Instrument Sans : body netral & tenang
 * — JetBrains Mono  : label kecil
 */
const display = Fraunces({
  subsets: ["latin"], variable: "--font-fraunces", display: "swap",
  axes: ["SOFT", "WONK", "opsz"],
});
const body = Instrument_Sans({
  subsets: ["latin"], variable: "--font-instrument", display: "optional", style: ["normal", "italic"],
});
const mono = JetBrains_Mono({
  subsets: ["latin"], variable: "--font-jetbrains", display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(sites.profile.url),
  title: { default: sites.profile.title, template: "%s | Rchibnu" },
  description: sites.profile.description,
  keywords: [...sites.profile.keywords],
  applicationName: sites.profile.shortTitle,
  authors: [{ name: rchibnu.identity.fullName, url: sites.profile.url }],
  creator: rchibnu.identity.fullName,
  alternates: { canonical: "/" },
  openGraph: {
    type: "profile", url: sites.profile.url,
    title: sites.profile.title, description: sites.profile.description,
    siteName: sites.profile.shortTitle,
    locale: sites.profile.locale,
  },
  twitter: { card: "summary_large_image", title: sites.profile.title, description: sites.profile.description },
  robots: {
    index: true, follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

// Menandai bahwa JS hidup: animasi reveal baru diaktifkan lewat kelas .js ini.
// Tanpa JS, konten tetap terlihat penuh (tidak ada halaman kosong).
// Situs ini gelap permanen (identitas Null, Anomaly Detected): tema
// dipaksa dark dan pilihan light lama pengunjung ditimpa.
const themeScript = `try{document.documentElement.classList.add("js");localStorage.setItem("theme","dark");document.documentElement.dataset.theme="dark"}catch(e){document.documentElement.dataset.theme="dark"}`;

const socials = [
  { label: "GitHub", href: rchibnu.contact.github ?? "#", icon: <GitHub size={16} /> },
  { label: "Instagram", href: rchibnu.contact.instagram ?? "#", icon: <Instagram size={16} /> },
  { label: "Email", href: `mailto:${rchibnu.contact.email}`, icon: <Mail size={16} /> },
  // WhatsApp hanya tampil bila nomornya memang diisi di data kontak.
  ...(rchibnu.contact.whatsapp
    ? [{ label: "WhatsApp", href: waLink(rchibnu.contact.whatsapp), icon: <WhatsApp size={16} /> }]
    : []),
];

/* ── Structured data (schema.org) ───────────────────────────────────────────
 * WebSite + Person. Person inilah yang menghubungkan nama "Rchibnu" /
 * "Ibnu Hambal" dengan situs ini di mata Google (Knowledge Graph). */
const sameAs = socialSameAs(rchibnu.contact);
const knowsAbout = rchibnu.skills.groups.flatMap((g) => g.items).slice(0, 30);

const structuredData = [
  websiteSchema({
    siteUrl: sites.profile.url,
    name: sites.profile.shortTitle,
    alternateName: rchibnu.identity.fullName,
    description: sites.profile.description,
    logoUrl: `${sites.profile.url}/icon.png`,
    sameAs,
  }),
  personSchema({
    name: rchibnu.identity.fullName,
    alternateName: rchibnu.identity.handle,
    url: sites.profile.url,
    jobTitle: rchibnu.identity.role,
    description: rchibnu.bio.short,
    imageUrl: rchibnu.identity.photo ? `${sites.profile.url}${rchibnu.identity.photo}` : undefined,
    location: rchibnu.identity.location,
    sameAs,
    knowsAbout,
    worksFor: "PT ASQI Digital Innovation",
  }),
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      data-site="profile"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {structuredData.map((schema, i) => (
          <JsonLd key={i} data={schema} />
        ))}
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-[var(--accent-ink)]"
        >
          Lompat ke konten
        </a>

        <CursorDot variant="petal" />
        <WisteriaPetals />

        <Navbar
          brand="Rchibnu"
          site="profile"
          links={nav.profile}
          socials={socials}
          crossLink={{ label: "Karya: aruthtales.my.id", href: "https://aruthtales.my.id" }}
        />

        <main id="main">{children}</main>

        <Footer
          brand="Rchibnu"
          site="profile"
          tagline="Something that has passed, but still leaves a feeling."
          note="Null, Anomaly Detected"
          email={rchibnu.contact.email ?? undefined}
          whatsapp={rchibnu.contact.whatsapp ?? undefined}
          columns={[
            {
              title: "Profile",
              links: [
                { label: "About", href: "/about" },
                { label: "Skills", href: "/skills" },
                { label: "Certificates", href: "/certificates" },
                { label: "Contact", href: "/contact" },
              ],
            },
            {
              title: "Work",
              links: [
                { label: "aruthtales.my.id", href: "https://aruthtales.my.id" },
                { label: "The Work", href: "https://aruthtales.my.id/work" },
                { label: "Learning Vault", href: "https://aruthtales.my.id/lab" },
              ],
            },
          ]}
          socials={socials}
          status={{ available: true, location: "Cianjur, Indonesia" }}
        />
      </body>
    </html>
  );
}
