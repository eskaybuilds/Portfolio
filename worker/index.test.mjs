import assert from "node:assert/strict";
import test from "node:test";

const track = {
  name: "Song",
  artists: [{ name: "A" }, { name: "B" }],
  album: { images: [{ url: "640" }, { url: "300" }, { url: "64" }] },
  external_urls: { spotify: "https://open.spotify.com/track/1" },
};
const song = { title: "Song", artist: "A, B", image: "300", url: "https://open.spotify.com/track/1" };

let run = 0;

// Each call gets a fresh copy of the Worker, so its in-memory cache never leaks between tests.
async function ask(replies, stored = { access_token: "token" }) {
  const { default: worker } = await import(`./index.mjs?run=${run++}`);
  const kv = new Map(Object.entries(stored));
  const calls = [];
  globalThis.fetch = async (url) => {
    const name = new URL(url).pathname.split("/").pop();
    calls.push(name);
    const [status, body] = replies[name];
    return new Response(body ? JSON.stringify(body) : null, { status });
  };
  const env = { SPOTIFY: { get: async (key) => kv.get(key) ?? null, put: async (key, value) => kv.set(key, value) } };
  const request = () => worker.fetch(new Request("https://worker.test"), env);
  const res = await request();
  return { res, body: await res.json(), kv, calls, request };
}

test("returns the playing track and reuses it for the next visitor", async () => {
  const { body, calls, request } = await ask({ "currently-playing": [200, { is_playing: true, item: track }] });
  assert.deepEqual(body, { playing: true, ...song });
  await request();
  assert.deepEqual(calls, ["currently-playing"]);
});

test("returns a podcast episode with its show", async () => {
  const item = { name: "Ep 1", show: { name: "Show" }, images: [{ url: "big" }], external_urls: { spotify: "link" } };
  const { body } = await ask({ "currently-playing": [200, { is_playing: true, item }] });
  assert.deepEqual(body, { playing: true, title: "Ep 1", artist: "Show", image: "big", url: "link" });
});

for (const [name, reply] of [
  ["nothing is open", [204]],
  ["playback is paused", [200, { is_playing: false, item: track }]],
  ["an ad is playing", [200, { is_playing: true, item: null }]],
]) {
  test(`returns the last played track when ${name}`, async () => {
    const { body } = await ask({ "currently-playing": reply, "recently-played": [200, { items: [{ track }] }] });
    assert.deepEqual(body, { playing: false, ...song });
  });
}

test("refreshes the access token and keeps a rotated refresh token", async () => {
  const { res, kv } = await ask(
    {
      token: [200, { access_token: "new", refresh_token: "rotated", expires_in: 3600 }],
      "currently-playing": [200, { is_playing: true, item: track }],
    },
    { refresh_token: "old" },
  );
  assert.equal(res.status, 200);
  assert.equal(kv.get("refresh_token"), "rotated");
  assert.equal(kv.get("access_token"), "new");
});

test("returns 502, readable by the site, when Spotify fails", async (t) => {
  t.mock.method(console, "error", () => {});
  const { res } = await ask({ "currently-playing": [429] });
  assert.equal(res.status, 502);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
});
