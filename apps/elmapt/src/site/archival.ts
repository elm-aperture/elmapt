import type { MediaKind } from "../components/MediaIcon";

/* The archival page at /archival. Sections are reachable by id
 * (/archival#digital, #analog, #pricing, #gift, #details). */

export type ArchivalBlock = {
  readonly heading: string;
  /** Hide the body behind a "Read more" toggle. */
  readonly collapsed?: boolean;
  readonly body?: readonly string[];
  readonly list?: readonly string[];
  /** Name / detail rows, such as a format and the disc types it covers. */
  readonly table?: readonly (readonly [string, string, MediaKind?])[];
  /** Small print shown under the block's rows. */
  readonly note?: string;
  /** Item / price rows, always shown (not collapsed like `table`). */
  readonly prices?: readonly (readonly [string, string, MediaKind?])[];
};

export type ArchivalSection = {
  readonly id: string;
  readonly title: string;
  /** Short name for the jump links at the top of the page. Leave out to
   * keep a section out of the jump links. */
  readonly short?: string;
  readonly lead?: string;
  /** Drawings shown beside the section title. */
  readonly icons?: readonly MediaKind[];
  readonly blocks: readonly ArchivalBlock[];
};

export type ArchivalStep = {
  readonly title: string;
  readonly body: string;
};

export const archival = {
  title: "Archival",
  subtitle:
    "Watch your old home movies again. We copy them off old discs, floppies and tapes onto a drive you can open on any computer.",
  steps: [
    {
      title: "Hand us the box",
      body: "Drop it off, or we'll pick it up anywhere in Dallas–Fort Worth.",
    },
    {
      title: "We copy everything",
      body: "Every disc, floppy and tape we can read goes onto one drive.",
    },
    {
      title: "Plug in and click",
      body: "Plug the drive into a computer and open one file to watch everything by date.",
    },
  ] satisfies readonly ArchivalStep[],
  story:
    "Media Archival is a home business. While working as a photographer, I wanted to recover my family's old footage so we could see what they captured. And now that I have the equipment, I want to offer this service to anyone who wants photos & videos brought to life again.",
  /** Lead-in for the "send us a photo" line; the page adds the links. */
  photo: "Not sure what you have?",
  sections: [
    {
      id: "digital",
      short: "Digital",
      icons: ["disc", "floppy"],
      title: "Digital Media Archival",
      lead: "Most computers can't read the small discs from old camcorders, or floppy disks, anymore. We can.",
      blocks: [
        {
          heading: "What we read",
          list: [
            "The small discs from DVD camcorders (mini DVDs)",
            "DVDs recorded or burned at home",
            "CDs, including burned photo CDs",
            "Floppy disks",
            "SD cards, flash drives and hard drives",
          ],
        },
        {
          heading: "What you get",
          body: [
            "Everything copied onto a drive, with one folder for each disc or device it came from.",
            "Sorting, renaming and fixing dates can be added. That costs more, so we talk through what you want first.",
          ],
        },
        {
          heading: "The drive",
          body: [
            "By default, your files come back on a 500 GB hard drive ($40). For very large projects we use a 1 TB drive ($80).",
            "Have an empty drive of your own? We'll use it and take that cost off. We'll talk through whether it has room for everything you're bringing.",
            "We can also deliver to a cloud storage service you already use. We can host your files in the cloud for you too, but we don't recommend it: it adds an ongoing monthly charge.",
          ],
        },
        {
          heading: "The viewer",
          body: [
            "Every drive includes a simple viewer at no charge. Open one file and your web browser shows every video by year, month and day. Photos can be set up the same way. It works without the internet or an account.",
          ],
        },
        {
          heading: "File recovery",
          collapsed: true,
          body: [
            "We aren't a data recovery lab, and don't charge their prices. Recovering deleted files can sometimes be easy; overwritten and formatted data, not so much. We're happy to give it a try with our favourite non-destructive recovery software.",
            "If you have lost media you'd like to attempt recovering, a quick consultation can help guide expectations on whether recovery seems possible. Only pay for what we find: we won't charge for unsuccessful recoveries.",
          ],
        },
        {
          heading: "Formats",
          table: [
            ["Mini DVD (8 cm)", "DVD-R, DVD+R, DVD-RW, DVD+RW, DVD-RAM", "disc-mini"],
            ["DVD (12 cm)", "DVD-R, DVD+R, DVD-RW, DVD+RW, DVD-R DL, DVD+R DL", "disc"],
            ["Blu-ray", "BD-R, BD-RE", "disc"],
            ["CD", "CD-R, CD-RW, CD-ROM", "disc"],
            ["Floppy (3.5-inch)", "1.44 MB, 720 KB", "floppy"],
            ["Memory cards", "SD, SDHC, SDXC, microSD", "sdcard"],
            ["Drives", "USB flash drives, external hard drives", "drive"],
          ],
        },
      ],
    },
    {
      id: "analog",
      short: "Analog",
      icons: ["vhs"],
      title: "Analog Media Archival",
      lead: "VHS tapes, and VHS-C: the small camcorder tapes that play inside a full-size VHS adapter.",
      blocks: [
        {
          heading: "What you get",
          body: [
            "Each tape as a video file, on the same drive and viewer as digital archival above.",
          ],
        },
        {
          heading: "Formats",
          table: [
            ["VHS", "Full-size tapes", "vhs"],
            ["VHS-C", "Compact camcorder tapes", "vhs-c"],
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
          heading: "Per order",
          prices: [
            ["Base fee", "$25"],
            ["Hard drive to keep (500 GB)", "$40", "drive"],
            ["Hard drive to keep (1 TB)", "$80", "drive"],
          ],
        },
        {
          heading: "Per item",
          prices: [
            ["DVD, Blu-ray or CD", "$2 each", "disc"],
            ["Floppy disk", "$2 each", "floppy"],
            ["SD card, flash drive or hard drive", "$2 per 32 GB of labeled size", "sdcard"],
            ["VHS tape", "$15 each", "vhs"],
            ["VHS-C tape", "$10 each", "vhs-c"],
            ["Mini DVD", "Schedule a consult", "disc-mini"],
          ],
          note: "Mini DVDs that were never finalized in the camcorder can take much more work to read, so we look at them with you first. We have a Sony DCR-DVD92, so discs from that model are covered.",
        },
        {
          heading: "Extras",
          prices: [
            ["Recovering deleted files", "$30 per device, only if we find files"],
            ["Sorting, renaming, fixing dates", "$30 per hour"],
            ["Rush turnaround", "+50%"],
            ["Travel in Dallas–Fort Worth", "Free"],
            ["Travel outside DFW", "IRS rate per mile"],
          ],
        },
      ],
    },
    {
      id: "gift",
      short: "Buying for someone",
      title: "Buying this for someone?",
      lead: "You can handle the order while we work with the recipient directly.",
      blocks: [
        {
          heading: "Pickup and delivery",
          body: [
            "We pick up and deliver anywhere in Dallas–Fort Worth. Outside DFW, we can arrange it for a mileage fee.",
          ],
        },
        {
          heading: "Payment",
          body: [
            "We take Cash App, Venmo, Zelle and PayPal, so whoever is paying doesn't need to be there.",
          ],
        },
      ],
    },
    {
      id: "details",
      title: "Good to know",
      blocks: [
        {
          heading: "Timing",
          body: [
            "Every job is different, but plan on at least a week. Rush turnaround is available for an added fee.",
          ],
        },
        {
          heading: "Your originals",
          body: [
            "Your originals come back to you. Once you have the new drive, we recommend making a copy of it.",
          ],
        },
        {
          heading: "If something can't be read",
          body: [
            "You aren't charged for discs, tapes or devices we can't read. The base fee and supplies still apply. If you paid for a new drive and nothing could be read, we refund the drive.",
          ],
        },
      ],
    },
  ] as readonly ArchivalSection[],
  rules:
    "Only bring us your own recordings and files, or ones you have the right to copy. We don't copy commercial or copy-protected movies, and we won't handle anything illegal.",
} as const;
