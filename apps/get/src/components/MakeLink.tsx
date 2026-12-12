import { useState } from "react";
import type { FormEvent } from "react";
import { pathFor, shareFromMega } from "../link";
import { openDelivery } from "../mega";

type State =
  | { phase: "idle" }
  | { phase: "working" }
  | { phase: "done"; url: string; name: string; copied: boolean }
  | { phase: "failed"; message: string };

/** get.elmapt.com/make: turns a MEGA folder link into a delivery link.
 * For the studio only; nothing links here. */
export function MakeLink() {
  const [input, setInput] = useState("");
  const [mega, setMega] = useState(false);
  const [state, setState] = useState<State>({ phase: "idle" });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const share = shareFromMega(input);
    if (!share) {
      setState({
        phase: "failed",
        message: "That isn't a MEGA folder link. It should look like mega.nz/folder/…#…",
      });
      return;
    }
    setState({ phase: "working" });
    try {
      const { root } = await openDelivery(share);
      const url = `${location.origin}${pathFor(share, root.name)}${mega ? "?mega" : ""}`;
      setState({ phase: "done", url, name: root.name, copied: false });
    } catch (error) {
      console.warn(error);
      setState({
        phase: "failed",
        message: "MEGA couldn't open that folder. Check the link and its key.",
      });
    }
  };

  const copy = async (url: string, name: string) => {
    await navigator.clipboard.writeText(url);
    setState({ phase: "done", url, name, copied: true });
  };

  return (
    <div className="get-message elm-container">
      <h1 className="elm-display">Make a delivery link</h1>

      <form className="get-make" onSubmit={submit}>
        <label className="get-make__label elm-label" htmlFor="mega">
          MEGA folder link
        </label>
        <div className="get-make__row">
          <input
            id="mega"
            className="get-make__input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://mega.nz/folder/…#…"
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <button
            className="elm-btn"
            type="submit"
            disabled={state.phase === "working"}
          >
            {state.phase === "working" ? "Opening…" : "Make link"}
          </button>
        </div>
        <label className="get-make__check">
          <input
            type="checkbox"
            checked={mega}
            onChange={(event) => setMega(event.target.checked)}
          />
          Recommend MEGA for this client (adds ?mega)
        </label>
        <p className="get-make__result" aria-live="polite">
          {state.phase === "failed" ? state.message : null}
          {state.phase === "done" ? (
            <>
              <a href={state.url}>{state.url}</a>
              <button
                type="button"
                className="get-make__copy"
                onClick={() => copy(state.url, state.name)}
              >
                {state.copied ? "Copied" : "Copy"}
              </button>
            </>
          ) : null}
        </p>
      </form>
    </div>
  );
}
