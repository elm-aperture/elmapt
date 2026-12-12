import type { ReactNode } from "react";
import { site } from "../site";

/** Sticky top bar: the wordmark, and on a delivery its name, key facts and
 * the Download all button. */
export function Nav({ children }: { children?: ReactNode }) {
  return (
    <nav className="get-nav">
      <div className="get-nav__inner elm-container">
        <a className="elm-wordmark get-nav__mark" href={site.home}>
          {site.name}
        </a>
        {children}
      </div>
    </nav>
  );
}
