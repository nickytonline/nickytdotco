import site from "./site";
import { socialLinks } from "./socials";

// Point every byline, talk and recording to the same person and profile.
export const author = {
  "@type": "Person",
  "@id": `${site.url}/#person`,
  name: site.authorName,
  url: `${site.url}/about/`,
};

export const profile = {
  ...author,
  alternateName: site.twitterHandle,
  image: `${site.url}/assets/images/colour-headshot-500x500.jpg`,
  jobTitle: "Software Engineer & Developer Advocate",
  homeLocation: { "@type": "City", name: "Montréal" },
  worksFor: {
    "@type": "Organization",
    name: "Pomerium",
    url: "https://pomerium.com",
  },
  sameAs: socialLinks.map(({ url }) => url),
  knowsAbout: [
    "Web Development",
    "Open Source",
    "TypeScript",
    "Model Context Protocol (MCP)",
    "Agentic AI",
    "Zero Trust Security",
    "Developer Advocacy",
    "OpenClaw",
  ],
};
