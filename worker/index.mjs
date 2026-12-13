// Returns what's playing on the owner's Spotify account. Runs on Cloudflare because the site itself is static.

let cached = { at: 0, body: "" };

async function spotify(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`${new URL(url).pathname} returned ${res.status}`);
  return res.status === 204 ? null : res.json();
}

// shortcut: KV takes up to a minute to sync, so a rotated token can fail briefly elsewhere; use a Durable Object if that shows.
async function accessToken(env) {
  const saved = await env.SPOTIFY.get("access_token");
  if (saved) return saved;

  const refreshToken = await env.SPOTIFY.get("refresh_token");
  if (!refreshToken) throw new Error("no refresh token: run auth.mjs");
  const token = await spotify("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)}` },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  // Save a rotated token first: the old one no longer works.
  if (token.refresh_token) await env.SPOTIFY.put("refresh_token", token.refresh_token);
  await env.SPOTIFY.put("access_token", token.access_token, { expirationTtl: token.expires_in - 120 });
  return token.access_token;
}

function describe(item, playing) {
  const images = item.images ?? item.album?.images ?? [];
  return {
    playing,
    title: item.name,
    artist: item.show?.name ?? (item.artists ?? []).map((artist) => artist.name).join(", "),
    image: (images[1] ?? images[0])?.url ?? null, // widest first; the second is about 300px
    url: item.external_urls?.spotify ?? null, // local files have no Spotify page
  };
}

async function nowPlaying(env) {
  const init = { headers: { Authorization: `Bearer ${await accessToken(env)}` } };
  const player = "https://api.spotify.com/v1/me/player";
  const now = await spotify(`${player}/currently-playing?additional_types=episode`, init);
  if (now?.is_playing && now.item) return describe(now.item, true);

  const recent = await spotify(`${player}/recently-played?limit=1`, init);
  const last = recent?.items?.[0]?.track;
  return last ? describe(last, false) : null;
}

const worker = {
  async fetch(_request, env) {
    const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
    try {
      if (Date.now() - cached.at > 30_000) {
        cached = { body: JSON.stringify(await nowPlaying(env)), at: Date.now() };
      }
      return new Response(cached.body, { headers: { ...headers, "Cache-Control": "public, max-age=30" } });
    } catch (error) {
      console.error(error.message);
      return new Response('{"error":"Spotify is unavailable"}', { status: 502, headers });
    }
  },
};

export default worker;
