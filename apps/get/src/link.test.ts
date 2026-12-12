import { describe as group, expect, it } from "vitest";
import {
  describe,
  megaFileUrl,
  megaFolderUrl,
  pathFor,
  shareFromMega,
  shareFromPath,
} from "./link";

const share = { handle: "4nIXQKjY", key: "deJ00Wx0GhsQK9eoE0kh-Q" };

group("shareFromMega", () => {
  it("reads the current folder format", () => {
    expect(
      shareFromMega("https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q"),
    ).toEqual(share);
  });

  it("reads the old format", () => {
    expect(
      shareFromMega("https://mega.nz/#F!4nIXQKjY!deJ00Wx0GhsQK9eoE0kh-Q"),
    ).toEqual(share);
  });

  it("ignores a path into the share", () => {
    expect(
      shareFromMega(
        "https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q/folder/abcdEFGH",
      ),
    ).toEqual(share);
  });

  it("rejects file links and junk", () => {
    expect(shareFromMega("https://mega.nz/file/4nIXQKjY#abc")).toBeNull();
    expect(shareFromMega("hello")).toBeNull();
  });
});

group("shareFromPath", () => {
  it("round-trips through pathFor", () => {
    const path = pathFor(share, "251207_smith_wedding");
    expect(path).toBe("/251207_smith_wedding/4nIXQKjYdeJ00Wx0GhsQK9eoE0kh-Q");
    expect(shareFromPath(path)).toEqual({
      share,
      slug: "251207_smith_wedding",
    });
  });

  it("works without a name", () => {
    expect(shareFromPath("/4nIXQKjYdeJ00Wx0GhsQK9eoE0kh-Q")?.share).toEqual(
      share,
    );
  });

  it("rejects the wrong length", () => {
    expect(shareFromPath("/name/4nIXQKjYdeJ00")).toBeNull();
    expect(shareFromPath("/")).toBeNull();
  });
});

group("MEGA links", () => {
  it("builds folder, subfolder and file links", () => {
    expect(megaFolderUrl(share)).toBe(
      "https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q",
    );
    expect(megaFolderUrl(share, "abcdEFGH")).toBe(
      "https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q/folder/abcdEFGH",
    );
    expect(megaFileUrl(share, "ijklMNOP")).toBe(
      "https://mega.nz/folder/4nIXQKjY#deJ00Wx0GhsQK9eoE0kh-Q/file/ijklMNOP",
    );
  });
});

group("describe", () => {
  it("splits date and title", () => {
    const { date, title } = describe("251207_smith_wedding");
    expect(title).toBe("smith wedding");
    expect(date?.getFullYear()).toBe(2025);
    expect(date?.getMonth()).toBe(11);
    expect(date?.getDate()).toBe(7);
  });

  it("leaves other names alone", () => {
    expect(describe("Holiday party")).toEqual({ title: "Holiday party" });
    expect(describe("251399_bad_date")).toEqual({ title: "251399_bad_date" });
  });
});
