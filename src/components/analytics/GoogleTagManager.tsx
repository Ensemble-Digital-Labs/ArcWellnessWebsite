/** Same container as Arc landing pages (e.g. emsella.arcwellness.net). */
export const GTM_ID =
  process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-P5JNDDHR";

/**
 * GoDaddy static export (`npm run build:godaddy`) installs GTM by post-processing
 * the exported HTML instead. If React also rendered these tags, the script would
 * strip and move them, the HTML would no longer match what React expects, and
 * every page would fail hydration (React error #418) and re-render on the client.
 */
const GTM_INSTALLED_BY_STATIC_EXPORT =
  process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

/**
 * Google’s official GTM install, as React:
 * 1) bootstrap script in `<head>`
 * 2) noscript iframe immediately after `<body>`
 *
 * Inline `<script>`, not `next/script` — Next’s Script loader moves the snippet
 * into a body loader that Search Console rejects.
 *
 * On Netlify this is the runtime install. On GoDaddy static export, Next still
 * inserts a hidden streaming div before the noscript (Search Console fails).
 * `npm run build:godaddy` post-processes HTML to place official snippets
 * first-in-head and immediately after `<body>`, so these render nothing there.
 */
export function GoogleTagManagerHead() {
  if (!GTM_ID || GTM_INSTALLED_BY_STATIC_EXPORT) return null;

  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`,
      }}
    />
  );
}

export function GoogleTagManagerNoscript() {
  if (!GTM_ID || GTM_INSTALLED_BY_STATIC_EXPORT) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
