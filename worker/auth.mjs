// Signs in to Spotify and saves the refresh token for the Worker. Spotify expires it after 180 days; run this again then.
// Usage, from worker/: node --env-file=.env auth.mjs

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) throw new Error("Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in worker/.env");

const redirect_uri = "http://127.0.0.1:8888/callback";
const state = randomUUID();

async function save(code) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}` },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri }),
  });
  if (!res.ok) throw new Error(`Spotify returned ${res.status}`);
  const { refresh_token } = await res.json();

  // Passed as a file because wrangler prints values given on the command line.
  const dir = mkdtempSync(join(tmpdir(), "spotify-"));
  try {
    const file = join(dir, "token");
    writeFileSync(file, refresh_token, { mode: 0o600 });
    const args = ["wrangler", "kv", "key", "put", "refresh_token", "--path", file, "--binding", "SPOTIFY", "--remote"];
    execFileSync("npx", args, { cwd: import.meta.dirname, stdio: "inherit" });
  } finally {
    rmSync(dir, { recursive: true });
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, redirect_uri);
  if (url.pathname !== "/callback" || url.searchParams.get("state") !== state) {
    res.writeHead(400).end("Unexpected request.");
    return;
  }
  // Stop only once the reply is sent, so the browser gets to show it.
  res.on("finish", () => {
    server.close();
    server.closeAllConnections();
  });
  try {
    const code = url.searchParams.get("code");
    if (!code) throw new Error(`Spotify sign-in failed: ${url.searchParams.get("error")}`);
    await save(code);
    res.end("Signed in. You can close this tab.");
    console.log("Saved. The Worker can now read what you're playing.");
  } catch (error) {
    res.writeHead(500).end("Something went wrong. Check the terminal.");
    console.error(error.message);
    process.exitCode = 1;
  }
});

server.listen(8888, "127.0.0.1", () => {
  const query = new URLSearchParams({
    client_id: id,
    response_type: "code",
    redirect_uri,
    state,
    scope: "user-read-currently-playing user-read-recently-played",
  });
  console.log(`Open this link and approve access:\n\nhttps://accounts.spotify.com/authorize?${query}\n`);
});
