import { useEffect } from "react";
import { MediaIcon } from "../components/MediaIcon";
import { PageHeader } from "../components/PageHeader";
import { pathToBooking } from "../router/routes";
import { useLocation } from "../router/useRoute";
import { archival } from "../site/archival";
import type { ArchivalBlock } from "../site/archival";
import { site } from "../site/site";
import "../styles/work.css";
import "../styles/archival.css";

function Block({ block }: { block: ArchivalBlock }) {
  return (
    <div className="archival__block">
      <h3 className="archival__head elm-label">{block.heading}</h3>
      <div className="archival__content">
        {block.body && block.collapsed ? (
          <details className="archival__more">
            <summary className="archival__summary">Read more</summary>
            <div className="archival__folded">
              {block.body.map((line) => (
                <p key={line} className="elm-body">
                  {line}
                </p>
              ))}
            </div>
          </details>
        ) : (
          block.body?.map((line) => (
            <p key={line} className="elm-body">
              {line}
            </p>
          ))
        )}
        {block.list ? (
          <ul className="archival__list elm-body">
            {block.list.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}
        {block.prices ? (
          <dl className="archival__table archival__table--prices">
            {block.prices.map(([name, price, icon]) => (
              <div key={name} className="archival__row">
                <dt>
                  <span className="archival__glyph">
                    {icon ? <MediaIcon kind={icon} /> : null}
                  </span>
                  {name}
                </dt>
                <dd>{price}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {block.note ? <p className="archival__note">{block.note}</p> : null}
        {block.table ? (
          <details className="archival__more">
            <summary className="archival__summary">
              Show all {block.table.length} formats
            </summary>
            <dl className="archival__table">
              {block.table.map(([name, detail, icon]) => (
                <div key={name} className="archival__row">
                  <dt>
                    <span className="archival__glyph">
                      {icon ? <MediaIcon kind={icon} /> : null}
                    </span>
                    {name}
                  </dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </details>
        ) : null}
      </div>
    </div>
  );
}

export function ArchivalPage() {
  const { hash } = useLocation();

  /* The router resets scroll on navigation and doesn't follow anchors, so
   * bring #digital, #analog and the rest into view here, after that reset. */
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    target?.scrollIntoView();
  }, [hash]);

  return (
    <article className="archival">
      <PageHeader title={archival.title} subtitle={archival.subtitle} />

      <div className="archival__body elm-container">
        <nav className="archival__jump" aria-label="On this page">
          {archival.sections.map((section) =>
            section.short ? (
              <a key={section.id} href={`#${section.id}`}>
                {section.short}
              </a>
            ) : null,
          )}
        </nav>

        <div className="archival__intro">
          <ol className="archival__steps">
            {archival.steps.map((step, index) => (
              <li key={step.title} className="archival__step">
                <span className="archival__num elm-display">{index + 1}</span>
                <h2 className="archival__steptitle">{step.title}</h2>
                <p className="elm-body">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="archival__story elm-body">{archival.story}</p>
          <h3 className="archival__asktitle">{archival.photo}</h3>
          <p className="archival__photo elm-body">
            Text a photo of it to{" "}
            <a href={`sms:${site.contact.tel}`}>{site.contact.phone}</a>, or
            email it to{" "}
            <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.
          </p>
        </div>

        {archival.sections.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="archival__section"
          >
            <header className="archival__sectionhead">
              {section.icons ? (
                <div className="archival__icons">
                  {section.icons.map((icon) => (
                    <MediaIcon key={icon} kind={icon} />
                  ))}
                </div>
              ) : null}
              <h2 className="archival__title elm-display">{section.title}</h2>
              {section.lead ? (
                <p className="archival__lead">{section.lead}</p>
              ) : null}
            </header>
            {section.blocks.map((block) => (
              <Block key={block.heading} block={block} />
            ))}
          </section>
        ))}

        <p className="archival__rules elm-body">{archival.rules}</p>
      </div>

      <div className="gallerycta elm-container">
        <a className="elm-btn gallerycta__book" href={`tel:${site.contact.tel}`}>
          Call or text {site.contact.phone}
        </a>
        <a className="gallerycta__call" href={pathToBooking()}>
          or book a free consultation
        </a>
      </div>
    </article>
  );
}
