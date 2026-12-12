import { pathToLanding, pathToPeople, resolve } from "../router/routes";
import { landings } from "./landings";
import { states } from "./about";
import type { ServicePageData } from "./service";
import { site } from "./site";

/* The photo, video and audio page at /production. Sections are reachable by
 * id (/production#photo, #video, #audio, #pricing, #details). */

/** The audience landing pages that are live (a landing whose galleries are
 * all unpublished has no route). */
const audiences = landings
  .map((landing) => [landing.label, pathToLanding(landing)] as const)
  .filter(([, path]) => resolve(path).kind === "landing");

export const production: ServicePageData = {
  title: "Photo, Video & Audio",
  subtitle: `Homes, hotels, people and events, shot in ${site.area} since ${site.founded}.`,
  steps: [
    {
      title: "Free consultation",
      body: "Tell us what you need, where and when. If we can do it, we will.",
    },
    {
      title: "The shoot",
      body: "A 50% deposit holds your date. Travel anywhere in Dallas–Fort Worth is free.",
    },
    {
      title: "Delivery",
      body: "Edited files in about 7 business days, sent by private download link. Same-day delivery on request.",
    },
  ],
  ask: {
    title: "Planning a shoot?",
    lead: "Text the details to",
  },
  sections: [
    {
      id: "photo",
      short: "Photo",
      title: "Photography",
      lead: "Real estate, portraits and events, edited and ready to use.",
      icons: ["camera"],
      galleries: true,
      blocks: [
        {
          heading: "What you get",
          body: [
            "Every usable shot, edited. We don't cap photo counts. How many you get depends on the shoot: a carefully lit interior might be a few dozen photos, a busy event a few thousand.",
            "Want the raw files too? Just ask, they're yours.",
          ],
        },
        {
          heading: "Who it's for",
          links: audiences,
        },
        {
          heading: "Photographers",
          body: [
            "Choose a photographer when you book, or leave it to us.",
          ],
          links: [["Our Photographers", pathToPeople()]],
        },
      ],
    },
    {
      id: "video",
      short: "Video",
      title: "Videography",
      lead: "Video for the same homes, people and events we photograph.",
      icons: ["video"],
      blocks: [
        {
          heading: "Samples",
          body: [
            "A video gallery is coming soon. In the meantime, ask and we'll send references.",
          ],
        },
        {
          heading: "Editing",
          body: ["Editing is included in the price, for photo and video."],
        },
      ],
    },
    {
      id: "audio",
      short: "Audio",
      title: "Audio",
      lead: "Our background is in live event production, sound included.",
      icons: ["mic"],
      blocks: [
        {
          heading: "What we do",
          list: [
            "Sound for talks, ceremonies and parties",
            "Recording voiceovers, podcasts and music",
            "Cleaning up and mixing audio for video",
          ],
        },
      ],
    },
    {
      id: "pricing",
      short: "Pricing",
      title: "Pricing",
      lead: "These are our base prices. We're open to deals and offers.",
      blocks: [
        {
          heading: "Photo and video",
          prices: [
            ["First hour", "$100", "camera"],
            ["Each hour after", "$50", "camera"],
            ["Editing", "Included"],
            ["Raw files", "Included on request"],
          ],
        },
        {
          heading: "Audio",
          prices: [["Any audio work", "Schedule a consult", "mic"]],
        },
        {
          heading: "Travel",
          prices: [
            ["In Dallas–Fort Worth", "Free"],
            ["Outside DFW", "IRS rate per mile"],
          ],
        },
      ],
    },
    {
      id: "details",
      title: "Good to know",
      blocks: [
        {
          heading: "Deposit",
          body: ["A 50% deposit holds your date."],
        },
        {
          heading: "Delivery",
          body: [
            "Edited photos arrive in about 7 business days, by MEGA download link unless you'd like them another way.",
            "Need them sooner? Same-day delivery, and sometimes same-hour, is available on request.",
          ],
        },
        {
          heading: "Where we work",
          body: [
            `Based in ${site.area}. We've shot in ${states.length} states and travel across Texas and the southern US.`,
          ],
        },
      ],
    },
  ],
  cta: "book",
};
