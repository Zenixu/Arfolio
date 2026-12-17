export { cn } from "./lib/cn";
export { waLink, waDisplay } from "./lib/wa";

/* Ikon (SVG inline, bukan emoji/font ikon) */
export * from "./components/Icon";
export { AruthtaleMark, RchibnuMark, Mark } from "./components/Logo";
export { TechIcon, TechStack, techIconSlug, hasTechIcon } from "./components/TechIcon";
export { VideoBanner } from "./components/Banner";

/* Primitif */
export { Tag } from "./components/Tag";
export { Thumb } from "./components/Thumb";
export { Button } from "./components/Button";
export { SectionHeading } from "./components/SectionHeading";
export { Reveal } from "./components/Reveal";
export { JsonLd } from "./components/JsonLd";

/* Navigasi & kerangka */
export { Navbar } from "./components/Navbar";
export { Footer, type SocialLink } from "./components/Footer";

/* Kartu */
export { ProjectCard } from "./components/ProjectCard";
export { LabCard } from "./components/LabCard";
export { CertificateCard } from "./components/CertificateCard";
export { CertificateDeck } from "./components/CertificateDeck";
export { ProfileCard } from "./components/ProfileCard";
export { CrossLink } from "./components/CrossLink";
export { SkillOrbit } from "./components/SkillOrbit";
export { SkillGlobe3D } from "./components/SkillGlobe3D";
export { Ouroboros } from "./components/Ouroboros";
export { Ouroboros3D } from "./components/Ouroboros3D";
export { ConstellationField } from "./components/Constellation";
export { WisteriaPetals } from "./components/WisteriaPetals";
export { WisteriaTree } from "./components/WisteriaTree";
export { SpaceCorridor } from "./components/SpaceCorridor";
export { LearningVault } from "./components/LearningVault";
export { GitHubHeatmap } from "./components/GitHubHeatmap";
export { SocialLinks, TechList, type Social } from "./components/SocialLinks";

/* Gerak & interaksi */
export {
  SpotlightCard, CursorDot, Marquee,
  CountUp, TiltCard, SkillBar, useInView, useScrollY,
  Parallax, TextReveal, StickyStack, ScrollTicker, ScrollSweep,
} from "./components/Motion";
export {
  Stagger, StaggerItem, MagneticButton, PageTransition,
} from "./components/MotionPrimitives";
