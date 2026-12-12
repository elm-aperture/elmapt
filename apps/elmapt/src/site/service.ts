import type { MediaKind } from "../components/MediaIcon";

/* Shape of a long service page (/archival, /development), rendered by
 * pages/ServicePage.tsx. */

export type ServiceBlock = {
  readonly heading: string;
  /** Hide the body behind a "Read more" toggle. */
  readonly collapsed?: boolean;
  readonly body?: readonly string[];
  readonly list?: readonly string[];
  /** Label / href pairs, shown as a list of links. */
  readonly links?: readonly (readonly [string, string])[];
  /** Name / detail rows behind a "Show all" toggle, such as formats. */
  readonly table?: readonly (readonly [string, string, MediaKind?])[];
  /** Small print shown under the block's rows. */
  readonly note?: string;
  /** Item / price rows, always shown (not collapsed like `table`). */
  readonly prices?: readonly (readonly [string, string, MediaKind?])[];
};

export type ServiceSection = {
  readonly id: string;
  readonly title: string;
  /** Short name for the jump links at the top of the page. Leave out to
   * keep a section out of the jump links. */
  readonly short?: string;
  readonly lead?: string;
  /** Drawings shown beside the section title. */
  readonly icons?: readonly MediaKind[];
  /** Show the gallery category tiles (photos) under the section title. */
  readonly galleries?: boolean;
  readonly blocks: readonly ServiceBlock[];
};

export type ServiceStep = {
  readonly title: string;
  readonly body: string;
};

export type ServicePageData = {
  readonly title: string;
  readonly subtitle: string;
  readonly steps: readonly ServiceStep[];
  /** A short first-person note under the steps. */
  readonly story?: string;
  /** The "reach out" prompt under the steps; the page adds the phone and
   * email links after `lead`. */
  readonly ask: { readonly title: string; readonly lead: string };
  readonly sections: readonly ServiceSection[];
  /** Fine print above the closing button. */
  readonly rules?: string;
  /** Closing button: phone first, the consultation form first, or text and
   * email only (for services the booking form doesn't cover). */
  readonly cta: "call" | "book" | "contact";
};
