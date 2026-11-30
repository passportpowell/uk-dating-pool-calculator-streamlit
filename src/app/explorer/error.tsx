"use client";
import Link from "next/link";
import SiteShell from "@/components/SiteShell";

// Route boundary: an unexpected explorer failure shows recoverable UI instead
// of a blank page. Known suppressed-cell cases are handled inside the page.
export default function ExplorerError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <SiteShell activePage="/explorer">
      <section className="panel unavailable" role="alert">
        <h1>The data explorer could not show these settings</h1>
        <p>{error.message || "An unexpected error occurred."}</p>
        <p className="actions">
          <button type="button" onClick={() => unstable_retry()}>
            Reset the explorer
          </button>{" "}
          <Link href="/">Open the calculator</Link>
        </p>
      </section>
    </SiteShell>
  );
}
