export interface SocialLink {
  name: string;
  url: string;
  icon: string;
  brand: string;
  description: string;
}

export const socialLinks: SocialLink[] = [
  {
    name: "YouTube",
    url: "https://youtube.com/@nickytonline",
    icon: "youtube",
    brand: "youtube",
    description: "Tutorials, talks, livestreams, and technical demos",
  },
  {
    name: "GitHub",
    url: "https://github.com/nickytonline",
    icon: "github",
    brand: "github",
    description: "Projects and open-source work",
  },
  {
    name: "X (Twitter)",
    url: "https://x.com/nickytonline",
    icon: "twitter",
    brand: "x",
    description: "Short takes on AI, security, and developer tooling",
  },
  {
    name: "LinkedIn",
    url: "https://linkedin.com/in/nickytonline",
    icon: "linkedin",
    brand: "linkedin",
    description: "DevRel, AI, security, and conference updates",
  },
  {
    name: "Dev.to",
    url: "https://dev.to/nickytonline",
    icon: "devto",
    brand: "devto",
    description: "Technical writing and experiments",
  },
  {
    name: "Twitch",
    url: "https://twitch.tv/nickytonline",
    icon: "twitch",
    brand: "twitch",
    description: "Live coding, demos, and community conversations",
  },
  {
    name: "Bluesky",
    url: "https://bsky.app/profile/nickyt.online",
    icon: "globe",
    brand: "bluesky",
    description: "A quieter feed for tech and community conversations",
  },
  {
    name: "Mastodon",
    url: "https://hachyderm.io/@nickytonline",
    icon: "mastodon",
    brand: "mastodon",
    description: "Tech conversations on the Fediverse",
  },
];
