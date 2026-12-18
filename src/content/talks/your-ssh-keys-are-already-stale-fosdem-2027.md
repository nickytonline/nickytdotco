---
title: "Your SSH Keys Are Already Stale"
date: 2027-01-30T16:30:00+01:00
endDate: 2027-01-30T16:50:00+01:00
upcoming: true
cover_image: /assets/talks/fosdem-2027-your-ssh-keys-are-already-stale.jpg
cover_image_large: /assets/talks/fosdem-2027-your-ssh-keys-are-already-stale.jpg
venue:
  name: "FOSDEM 2027"
  url: "https://fosdem.org/2027/schedule/event/fosdem-2027-12842-your-ssh-keys-are-already-stale/"
  location: "Identity and Access Management devroom, Room UA2.114 (Baudoux), Building U, Brussels, Belgium"
sessionUrl: "https://fosdem.org/2027/schedule/event/fosdem-2027-12842-your-ssh-keys-are-already-stale/"
tags: ["ssh", "security", "devops", "sre", "identity", "infrastructure"]
---

Someone on your team left six months ago. Their SSH key is probably still on a server somewhere.

Static SSH keys scale poorly. Teams change, contractors rotate off, keys get copied, and `authorized_keys` quietly turns into infrastructure archaeology.

This talk treats SSH as an identity-aware access problem. The question becomes, "should this person connect right now?", not "was this key copied to the right hosts?"

We'll walk through replacing long-lived SSH keys with a protocol-aware SSH reverse proxy, an OpenSSH user Certificate Authority (CA), browser-based OIDC sign-in, and centralized policy evaluation on every connection. Developers keep using stock `ssh`. Target hosts only run stock `sshd`, with no extra daemon or custom tunnel CLI.

We'll cover:

- Why `authorized_keys` breaks down: key sprawl, stale contractor access, and drift between your identity provider and the hosts.
- Short-lived SSH certificates: configure upstream `sshd` once with `TrustedUserCAKeys`, so you stop distributing a key for every person on every server.
- Protocol-aware SSH proxying and policy: a stock `ssh` connection goes through browser OIDC sign-in, central policy checks identity, groups, and request context, and the proxy mints a short-lived user certificate for the upstream `sshd` on the fly.
- Operational realities: revoke access centrally, in real time. You still deploy `TrustedUserCAKeys` to hosts, and you still plan break-glass access if the proxy or IdP is down.

Examples use Pomerium (Apache 2.0) as the identity-aware proxy.

This one is on Saturday 30 January 2027, 16:30 to 16:50 CET (10:30 to 10:50 AM ET). FOSDEM is free and open to everyone. The session is on the [FOSDEM schedule](https://fosdem.org/2027/schedule/event/fosdem-2027-12842-your-ssh-keys-are-already-stale/).
