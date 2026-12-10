---
title: "Authorization After OAuth: Controlling Tools on Hosted MCP Servers You Don't Own"
date: 2026-12-09T18:00:00-05:00
endDate: 2026-12-09T20:30:00-05:00
upcoming: true
cover_image: /assets/talks/aaif-toronto-agentic-ai-night-2026.jpg
cover_image_large: /assets/talks/aaif-toronto-agentic-ai-night-2026.jpg
venue:
  name: "AAIF Toronto: Agentic AI Night"
  location: "Cohere Office, Downtown Toronto, ON, Canada"
slideDeck: "https://aaif-to26.netlify.app/"
photos:
  - src: ../../assets/talks/aaif-toronto-2026/photo-1.jpg
    alt: "Nick Taylor presenting at a podium in front of the title slide \"Authorization After OAuth: Controlling Tools on Hosted MCP Servers You Don't Own\" at AAIF Toronto, with attendees seated in front and a decorated Christmas tree on the right."
  - src: ../../assets/talks/aaif-toronto-2026/photo-2.jpg
    alt: "Nick Taylor speaking into a microphone at the podium, with the edge of the slide screen on the left, a lit Christmas tree on the right, and attendees in the foreground."
  - src: ../../assets/talks/aaif-toronto-2026/photo-3.jpg
    alt: "A full room of attendees at long tables watching Nick Taylor present the \"MCP Gateways\" slide at the AAIF Toronto meetup."
  - src: ../../assets/talks/aaif-toronto-2026/photo-4.jpg
    alt: "Nick Taylor standing beside the screen showing a YAML config for the demo's MCP gateway, with a decorated Christmas tree on the right."
  - src: ../../assets/talks/aaif-toronto-2026/photo-5.jpg
    alt: "Nick Taylor gesturing with a microphone in hand in front of the \"MCP Gateways\" slide, next to a decorated Christmas tree."
tags: ["mcp", "security", "zero trust", "agentic ai", "oauth", "pomerium", "github"]
---

Hosted MCP servers usually give you two knobs: broad OAuth scopes upstream, and tool exposure at deploy time.

Your engineers may be allowed to do almost anything GitHub permits. Their agents should not. You might want an agent to open a pull request, but leave merging to a human. If you do not operate the hosted server, you cannot add that distinction there.

This talk shows how to close that gap with an identity-aware bridge. Pomerium sits in front of a hosted MCP server, handles OAuth for the user, evaluates per-tool and per-identity policy on each MCP call, and audits tool names and arguments. The interesting part is applying a proven proxy pattern to MCP so authorization happens at runtime, not deploy time.

I will demo this live against GitHub's hosted MCP server, with the audit log visible. The agent opens a pull request. Then we flip one policy toggle and the same agent is blocked from merging, without changing the client, server, or GitHub permissions.

GitHub is the marquee demo, but the pattern is broader: add policy and audit controls for hosted MCP servers you don't own.
