import { useMemo } from "react";
import { shareFromPath } from "./link";
import { site } from "./site";
import { Broken, DeliveryPage } from "./components/DeliveryPage";
import { MakeLink } from "./components/MakeLink";
import { Help } from "./components/Help";
import { Nav } from "./components/Nav";

export default function App() {
  const route = useMemo(() => {
    const path = location.pathname;
    if (path === "/" || path === "") return { kind: "home" as const };
    // The studio's link maker: unlisted, not for clients.
    if (path === "/make" || path === "/make/") return { kind: "make" as const };
    const found = shareFromPath(path);
    return found ? { kind: "delivery" as const, ...found } : { kind: "broken" as const };
  }, []);

  return (
    <div className="elm-page">
      <div className="elm-ambient" aria-hidden="true" />
      {route.kind === "delivery" ? null : <Nav />}
      {route.kind === "home" ? (
        <Help
          heading="Looking for your files?"
          lead="Open the full link we sent you; it takes you straight to your photos and videos."
        />
      ) : null}
      {route.kind === "make" ? <MakeLink /> : null}
      {route.kind === "broken" ? <Broken /> : null}
      {route.kind === "delivery" ? (
        <DeliveryPage share={route.share} slug={route.slug} />
      ) : null}
      <footer className="get-foot">
        <div className="get-foot__inner elm-container">
          <span>
            © {new Date().getFullYear()} {site.name}
          </span>
          <a href={`sms:${site.tel}`}>{site.phone}</a>
          <a href={`mailto:${site.email}`}>{site.email}</a>
        </div>
      </footer>
    </div>
  );
}
