const getSiteUrl = (_context = process.env.CONTEXT) => {
  return "https://www.nickyt.co";
};

export const speakingHighlights =
  "GitHub Universe, AI Engineer Europe, All Things Open, and Nerdearla";

export interface SiteConfig {
  name: string;
  shortDesc: string;
  url: string;
  twitterHandle: string;
  mastodonHandle: string;
  authorName: string;
  maxPostsPerPage: number;
  paymentPointer: string;
  faviconPath: string;
}

export const site: SiteConfig = {
  name: "Nick Taylor",
  shortDesc:
    "Nick Taylor is a software engineer and developer advocate in Montréal. He builds open source tools and shares what he learns about web development, AI and homelabs.",
  url: getSiteUrl(),
  twitterHandle: "@nickytonline",
  mastodonHandle: "@nickytonline@hachyderm.io",
  authorName: "Nick Taylor",
  maxPostsPerPage: 3,
  paymentPointer: "$ilp.uphold.com/MZMhAWA7bkGa",
  faviconPath: "/assets/images/favicon.svg",
};

export default site;
