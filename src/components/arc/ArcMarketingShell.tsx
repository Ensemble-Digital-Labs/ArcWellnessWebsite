import type { ReactNode } from "react";
import { ArcFooter } from "@/components/arc/ArcFooter";
import { ArcScrollShell } from "@/components/arc/ArcScrollShell";
import { ARC_MAIN_CONTENT_ID, ArcSkipLink } from "@/components/arc/ArcSkipLink";
import { SiteHeader, type ArcSiteHeaderProps } from "@/components/arc/SiteHeader";

type ArcMarketingShellProps = {
  children: ReactNode;
  headerProps?: Omit<ArcSiteHeaderProps, "homeHref">;
};

/** Homepage chrome: overlay header, Lenis scroll shell, pinned footer. */
export function ArcMarketingShell({ children, headerProps }: ArcMarketingShellProps) {
  return (
    <>
      <ArcSkipLink />
      <SiteHeader homeHref="/" {...headerProps} />
      <ArcScrollShell>
        <main id={ARC_MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          {children}
        </main>
        <ArcFooter />
      </ArcScrollShell>
    </>
  );
}
