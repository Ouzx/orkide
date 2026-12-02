# No address is kept

```tree
Legend: ① must read
① Visitor privacy: a visitor's IP address is never stored; it is hashed, with a secret wherever the hash is kept, and each use of the hash is scoped so it cannot follow a visitor
├── 1. The hash → SHA-256 of a string, hex → apps/api/src/shared/hash.ts#sha256Hex
├── 2. Contact → the sender's IP, salted with the auth secret, kept to correlate abuse ← see [[docs/flows/contact]] → apps/api/src/modules/contact/contact.service.ts
├── 3. Analytics → IP and user agent, salted with the secret and the day: unique visitors per day, unlinkable across days ← see [[docs/flows/analytics]] → apps/api/src/modules/stats/stats.service.ts
├── 4. Presence → a short unsalted tag of the IP on each socket, held only while it is open, for the per-visitor limit only (reversible for IPv4, so never stored) ← see [[docs/flows/live-visitors]] → apps/api/src/modules/live/live-visitors.ts
├── 5. Logs → no address is a log field, and cookies and authorization headers are redacted ← see [[docs/flows/logging]]
├── 6. ① Videos → a post's video is a link to it and a play button until pressed; only then does the page create the YouTube or Vimeo player, which receives the visitor's address, so nothing needs consent before ← see [[docs/flows/rich-text]] → apps/web/src/shared/components/DocumentArticle.astro
├── 7. A signed-in admin → Better Auth's session row keeps the admin's IP and user agent, unhashed; visitors never sign in ← see [[docs/flows/auth]] → packages/db/src/schema/auth.ts
└── 8. Told → the privacy page says all of this in the visitor's language; a change here changes its messages too ← see [[docs/flows/pages]] → apps/web/src/pages/privacy.astro
```

Whole files, for a change outside the symbols the nodes name:

- `apps/api/src/shared/hash.ts`

## The hash

Salted with `BETTER_AUTH_SECRET`, so the hashes cannot be reversed or recomputed without it. The browser stores nothing for analytics: no cookie, no local storage.

## Videos

The renderer stores a video as a facade (`a.embed-facade` inside `figure.embed`): the video's title, its host's name and a play mark, linking to the video's page, with no thumbnail, since a thumbnail would come from the host too. The article's script turns a press into the player: an `<iframe>` on `youtube-nocookie.com` or `player.vimeo.com` (`dnt=1`), sandboxed as before, with `autoplay` so one press plays. Until then no request leaves for either host, which is why the privacy page can say there is nothing to consent to; it says what pressing play does (`privacy_video_*`). Without JavaScript the link opens the video on its own site. A modified click (new tab) does the same. The admin's editor still shows the player itself: the owner chose the video.
