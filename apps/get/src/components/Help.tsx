import { site } from "../site";

/** What a client sees without a working delivery: the bare address, a link
 * cut short, or a folder that won't open. Says what to do and how to reach
 * us, nothing else. */
export function Help({ heading, lead }: { heading: string; lead: string }) {
  return (
    <main className="get-help elm-container">
      <h1 className="get-help__title elm-display">{heading}</h1>
      <p className="get-help__lead">{lead}</p>
      <p className="get-help__lead">
        Still stuck? Text or email us and we'll send you a new link.
      </p>
      <div className="get-help__actions">
        <a className="elm-btn" href={`sms:${site.tel}`}>
          Text {site.phone}
        </a>
        <a className="elm-btn elm-btn--ghost" href={`mailto:${site.email}`}>
          Email us
        </a>
      </div>
    </main>
  );
}
