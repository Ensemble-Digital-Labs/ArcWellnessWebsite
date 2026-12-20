import type { Metadata } from "next";
import { ArcMarketingHome } from "@/components/arc/ArcMarketingHome";
import { ArcSitePreloader } from "@/components/arc/ArcSitePreloader";
import { SiteHeader } from "@/components/arc/SiteHeader";
import { images } from "@/content/site";
import { siteMeta } from "@/content/siteMeta";
import { isStaticExport } from "@/lib/staticExport";

/**
 * Preload the exact URLs the hero `<img>` requests (with their `?v=` cache key). A preload
 * for a different URL doesn't help the hero, and the browser downloads both.
 * GoDaddy static hosting has no `/_next/image` optimizer — preload raw assets there.
 */
const heroMobilePreload = isStaticExport
  ? images.heroMediaMobile
  : `/_next/image?url=${encodeURIComponent(images.heroMediaMobile)}&w=750&q=82`;
const heroDesktopPreload = isStaticExport
  ? images.heroMedia
  : `/_next/image?url=${encodeURIComponent(images.heroMedia)}&w=1080&q=82`;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** Same coordinates as the Google Maps pin in `siteMeta.mapsUrl`. */
const CLINIC_GEO = { latitude: 38.4850853, longitude: -90.3823193 };
const [, locality = "", region = "", postalCode = ""] =
  /^(.+),\s*([A-Z]{2})\s+(\d{5})$/.exec(siteMeta.address.line2) ?? [];

/** Clinic details for search results (name, address, phone, hours), from `siteMeta`. */
const clinicJsonLd = {
  "@context": "https://schema.org",
  "@type": "MedicalBusiness",
  "@id": "https://arcwellness.net/#clinic",
  name: siteMeta.brand,
  url: "https://arcwellness.net/",
  logo: "https://arcwellness.net/assets/branding/arc-wellness-logo-header.webp",
  image: `https://arcwellness.net${images.heroMedia.split("?")[0]}`,
  telephone: siteMeta.phoneTel,
  email: siteMeta.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: siteMeta.address.line1.replace(/\u00A0/g, " "),
    addressLocality: locality,
    addressRegion: region,
    postalCode,
    addressCountry: "US",
  },
  geo: { "@type": "GeoCoordinates", ...CLINIC_GEO },
  hasMap: siteMeta.mapsUrl,
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "17:00",
    },
  ],
};

export default function Home() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        href={heroMobilePreload}
        media="(max-width: 767px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href={heroDesktopPreload}
        media="(min-width: 768px)"
        fetchPriority="high"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(clinicJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ArcSitePreloader />
      <ArcMarketingHome header={<SiteHeader hideLogoInHero />} />
    </>
  );
}
