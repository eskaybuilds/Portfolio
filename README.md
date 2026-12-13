# Portfolio

Static Next.js site for Sikiru Razak.

- Site facts (links, experience, skills): `content/site.ts`
- Case studies: one `.mdx` file each in `content/case-studies/`. Adding a file adds the card and the page.
- Blog posts: one `.mdx` file each in `content/blog/`, starting with `export const meta = { title, summary, date: "YYYY-MM-DD" }`. Copy `content/blog/example.mdx` to start one; posts with `draft: true` are never listed. The Blog section and nav link appear once there is a published post.
- Portrait (About page only): `public/portrait.jpg`.
- "Currently vibing to" cassette (every page): `app/now-playing.tsx`, fed by the Worker in `worker/`. See [Spotify cassette](#spotify-cassette).

```bash
npm run dev
```

## Deploying

`npm run build` writes the static site to `out/`. On every push to `main`, `.github/workflows/deploy.yml` builds it and pushes `out/` to the `eskaybuilds/eskaybuilds.github.io` repo, which GitHub Pages serves at https://eskaybuilds.github.io. To preview locally: `python3 -m http.server 3210 -d out`.

## Spotify cassette

GitHub Pages can't hold a Spotify login, so a small Cloudflare Worker in `worker/` does. It is deployed by hand, separately from the site. The cassette and its icon stay hidden until `nowPlayingUrl` in `content/site.ts` is set, and for visitors who arrive while the Worker can't reach Spotify. "Play here" loads Spotify's embedded player, which doesn't use the Worker.

First-time setup, from `worker/`:

1. Create an app at https://developer.spotify.com/dashboard with the redirect URI `http://127.0.0.1:8888/callback`. The app owner needs Spotify Premium.
2. Create `worker/.env` (ignored by git) with `SPOTIFY_CLIENT_ID=...` and `SPOTIFY_CLIENT_SECRET=...`.
3. `npx wrangler login`
4. `npx wrangler kv namespace create SPOTIFY`, then paste the id into `wrangler.jsonc`.
5. `npx wrangler deploy`, then put the URL it prints in `nowPlayingUrl`.
6. `npx wrangler secret bulk .env`
7. `node --env-file=.env auth.mjs`, then open the link it prints.

**Every 180 days** Spotify expires the login and the cassette disappears. Repeat step 7.

Tests, from the project root: `node --test worker/*.test.mjs`.
