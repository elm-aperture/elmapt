import type { ServicePageData } from "./service";

/* The web and software page at /development. Sections are reachable by id
 * (/development#web, #software, #pricing). No prices: every project is
 * quoted after a consultation. */

export const development: ServicePageData = {
  title: "Web & Software",
  subtitle:
    "Websites and small apps for businesses and individuals, built by the person who made this one.",
  steps: [
    {
      title: "Tell us what you need",
      body: "Text or email us. We'll talk through what it should do and who it's for, free.",
    },
    {
      title: "We build it",
      body: "You see it take shape along the way and tell us what to change.",
    },
    {
      title: "It goes live",
      body: "We put it online and make sure it works on phones and computers.",
    },
  ],
  story:
    "Web work is something I do alongside photography, and you're looking at an example right now: I built this site myself. If you like how it looks and works, I can make one for you.",
  ask: {
    title: "Have something in mind?",
    lead: "Text a short description to",
  },
  sections: [
    {
      id: "web",
      short: "Web",
      title: "Web Design",
      lead: "Sites that load fast and read well on any screen.",
      icons: ["browser"],
      blocks: [
        {
          heading: "What we build",
          list: [
            "Business and portfolio sites",
            "Photo and video galleries",
            "Contact and booking forms that arrive in your email",
            "Pages for a single offer, product or event",
            "Simple online sales pages",
          ],
        },
        {
          heading: "This site",
          body: [
            "Everything here is our own work: the galleries, the booking form that emails us, and the setup that helps the pages show up in search. It's the best example of what we'd make for you.",
          ],
        },
        {
          heading: "Hosting",
          body: [
            "We can host the site and set up the domain, or hand it over to wherever you already keep things.",
          ],
        },
      ],
    },
    {
      id: "software",
      short: "Software",
      title: "Software Development",
      lead: "Small tools and apps built around how you already work.",
      icons: ["phone", "terminal"],
      blocks: [
        {
          heading: "What we build",
          list: [
            "Web apps with accounts and a database",
            "Phone apps for iOS and Android",
            "Internal tools such as trackers, calendars and dashboards",
            "Scripts and automations for repetitive work",
          ],
        },
        {
          heading: "Tools we use",
          body: [
            "React, TypeScript, Rust, PostgreSQL and Cloudflare, among others. We pick what suits the job.",
          ],
        },
      ],
    },
    {
      id: "pricing",
      short: "Pricing",
      title: "Pricing",
      lead: "Every project is different, so every project starts with a free consultation.",
      blocks: [
        {
          heading: "How quotes work",
          body: [
            "We talk through what you need, then give you a quote before any work begins.",
          ],
        },
        {
          heading: "Want more?",
          body: [
            "This page is the short version. If you're serious about a project, ask and I'll send a full resume and portfolio.",
          ],
        },
      ],
    },
  ],
  cta: "contact",
};
