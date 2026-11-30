import Link from "next/link";
import SiteShell from "@/components/SiteShell";
export default function Methodology() {
  return (
    <SiteShell activePage="/methodology">
      <div className="intro">
        <h1>How the estimate works</h1>
        <p>
          How the calculator combines population counts and survey data to estimate matches.
        </p>
      </div>
      <section className="methodology-copy">
        <h2>Start with the right population</h2>
        <p>
          The starting pool is everyone aged 18 or above of the selected sex, in
          the selected location, using the ONS mid-2025 estimates. The headline
          percentage keeps that denominator; a second share uses only the people
          in your age range, so both questions are answered. The 90+ group is
          included once.
        </p>
        <h2>Calculate within each age and sex</h2>
        <p>
          We apply the available rates within each age and sex group, then add
          their estimated counts. Qualification and ethnicity use one observed
          joint Census table.
        </p>
        <h2>What we have to assume</h2>
        <p>
          Published sources do not measure every requirement together. We
          assume independence between the remaining filters within each
          modelled stratum: their rates are multiplied without their joint
          distribution. Income, relationship status, children, health and other
          characteristics may still be related, so the combined count is an
          estimate. When two or more such filters are active, the result shows
          a warning beside the headline; no correction is applied.
        </p>
        <p>
          Income starts from the national all-age taxpayer rate. HMRC also
          publishes taxpayer counts, means and medians by age band; a linear
          programme finds the lowest and highest share each age band could have
          at each threshold. Where the national rate falls outside that range,
          the nearest allowed value is used and the result says so. The full
          range is shown beside the headline. Regions are then scaled by their
          own HMRC Table 3.11 rate; above £200,000 that table has no regional
          counts, so the national rate is used.
        </p>
        <p>
          Single and partnered rates follow the 2021 Census curve by single year
          of age, adjusted so every published 2025 LFS age band is reproduced
          exactly. This removes the artificial jump at age 30 that came from
          applying one 18–29 rate. English regions and Wales add their own
          Census offset, rebenchmarked so England and Wales still match the
          LFS at every age.
        </p>
        <p>
          Some tables cover England or England and Wales and are used as proxies
          elsewhere. Each result and the source library explain these limits.
          Height uses published averages and an assumed distribution; its
          sensitivity comparison has no claimed confidence level.
        </p>
        <h2>Read the breakdown</h2>
        <p>
          “Remaining” is the share of the original starting pool after that
          step. “Drop” is the share removed from the preceding step. The final
          step and headline use the same calculation.
        </p>
        <h2>Children and missing information</h2>
        <p>
          There are two children measures. The Census 2021 options count
          dependent children living in the same household and are measured
          together with living arrangement, sex, age and region, so they do not
          need an independence assumption with “Single” or “Living with a
          partner”. The older options measure under-18 children living
          permanently or temporarily with someone who has parental
          responsibility for them (Ipsos 2025), by age only. Someone outside that measure may still have children
          who never stay with them or grown-up children. The model does not
          separately identify biological/adopted parenthood or different
          co-parents. Result notes describe implemented requirements and known
          evidence limitations.
        </p>
        <p>
          Some divorced and widowed age bands rely on ONS cells that are
          suppressed. Suppressed cells are never treated as zero or filled in:
          those combinations show which ages are unavailable instead of a
          number.
        </p>
        <h2>Share and compare</h2>
        <p>
          The address bar only changes when you ask for a share link. The link
          keeps every requirement after the # in a versioned format, so it is
          not sent to the server; older links still open. Three scenarios can be
          compared in the current tab. Downloaded results retain requirements,
          the breakdown, the income range and source references.
        </p>
        <h2>Checking the evidence</h2>
        <p>
          A build script re-reads every extracted number from its retained
          original file and rebuilds the derived tables. Continuous integration
          fails if any extract no longer matches its source. The footer names
          the code build and evidence version behind each page.
        </p>
        <p>
          <Link href="/sources">Inspect every active source</Link>
        </p>
      </section>
    </SiteShell>
  );
}
