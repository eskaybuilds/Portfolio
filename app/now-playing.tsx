"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { link } from "./section";

type Track = { playing: boolean; title: string; artist: string; image: string | null; url: string | null };

const storageKey = "cassette";

// Open on wide screens, folded on phones where it would cover the page, unless the visitor has chosen.
function startsOpen() {
  try {
    const saved = sessionStorage.getItem(storageKey);
    return saved ? saved === "open" : matchMedia("(min-width: 40rem)").matches;
  } catch {
    return false; // Prerendering, or storage is blocked.
  }
}

function Reel({ x, playing }: { x: number; playing: boolean }) {
  return (
    <g className="reel" data-playing={playing}>
      <circle cx={x} cy="24" r="15" fill="#f5f5f4" />
      <circle cx={x} cy="24" r="10" fill="#121212" />
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <rect key={angle} x={x - 1.5} y="13" width="3" height="5" fill="#f5f5f4" transform={`rotate(${angle} ${x} 24)`} />
      ))}
    </g>
  );
}

/** Floating cassette with the track from worker/. Folds down to a Spotify icon; shows nothing until there is a track. */
export function NowPlaying({ url }: { url: string }) {
  const [track, setTrack] = useState<Track | null>(null);
  const [open, setOpen] = useState(startsOpen);
  // The song a visitor chose to play here. It stays put when I move on to another one.
  const [player, setPlayer] = useState<{ url: string; title: string } | null>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const playerFrame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      if (document.hidden) return;
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (res.ok) setTrack(await res.json());
      } catch {
        // Keep the last track: removing the cassette would cut off a song being played in it.
      }
    }

    load();
    const timer = setInterval(load, 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [url]);

  function toggle(next: boolean) {
    flushSync(() => setOpen(next)); // The other button has to be visible before it can take focus.
    (next ? closeButton : openButton).current?.focus();
    try {
      sessionStorage.setItem(storageKey, next ? "open" : "folded");
    } catch {
      // Private mode: the choice just won't be remembered.
    }
  }

  function playHere(url: string, title: string) {
    flushSync(() => setPlayer({ url, title }));
    playerFrame.current?.focus(); // The button that was clicked is gone.
  }

  if (!track) return null;

  const status = track.playing ? "Currently vibing to" : "Last vibed to";
  const summary = `${status}: ${track.title}, ${track.artist}`;

  return (
    <aside aria-label="What I'm listening to" className="spotify">
      <button
        ref={openButton}
        type="button"
        aria-label={`Open cassette. ${summary}`}
        title={summary}
        data-folded={open}
        onClick={() => toggle(true)}
        className="foldable fixed bottom-4 right-4 grid size-14 place-items-center rounded-full border border-white/20 bg-[#121212] shadow-xl"
      >
        {/* Plain img: the site is a static export, so there's no image optimiser to route through. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/spotify-icon.svg" alt="" width={34} height={32} />
        {/* Headphones sit around the button, not on the logo: Spotify doesn't allow changes to it. */}
        <svg viewBox="0 0 72 72" aria-hidden="true" className="pointer-events-none absolute -inset-[9px]">
          <path d="M5 36a31 31 0 0 1 62 0" fill="none" stroke="#8a8a8a" strokeWidth="4" />
          {[1, 61].map((x) => (
            <rect key={x} x={x} y="29" width="10" height="23" rx="5" fill="#3a3a3a" stroke="#8a8a8a" strokeWidth="1.5" />
          ))}
        </svg>
      </button>

      <div
        data-folded={!open}
        className="foldable fixed bottom-4 right-4 w-84 max-w-[calc(100vw-2rem)] rounded-xl border border-white/20 bg-linear-to-b from-[#3a3a3a] to-[#1f1f1f] px-5 pt-4 shadow-2xl"
      >
        {["left-1.5 top-1.5", "right-1.5 top-1.5", "bottom-1.5 left-1.5", "bottom-1.5 right-1.5"].map((corner) => (
          <svg key={corner} viewBox="0 0 10 10" aria-hidden="true" className={`absolute size-2.5 ${corner}`}>
            <circle cx="5" cy="5" r="4.5" fill="#8a8a8a" />
            <path d="M2.5 5h5M5 2.5v5" stroke="#1f1f1f" strokeWidth="1.2" />
          </svg>
        ))}

        {/* Paper label. The link colour goes dark green here to stay readable on cream. */}
        <div className="overflow-hidden rounded-md bg-[#f4ecd8] text-neutral-900 [--link:#14532d]">
          <div className="flex gap-3 p-2.5">
            {track.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={track.image} alt="" width={72} height={72} className="size-18 shrink-0 rounded-sm object-contain" />
            )}
            <div className="min-w-0 flex-1">
              <p className="pr-7 font-mono text-xs text-link">{status}</p>
              <p title={track.title} className="mt-0.5 line-clamp-2 pr-5 font-serif text-lg font-semibold leading-tight">
                {track.title}
              </p>
              <p title={track.artist} className="truncate text-sm text-neutral-700">
                {track.artist}
              </p>
            </div>
          </div>

          <div aria-hidden="true" className="border-y-4 border-[#1ed760] bg-[#1ed760] px-8">
            <svg viewBox="0 0 220 48" className="block w-full rounded-full bg-[#121212]">
              {/* Wound tape: a full spool on the left, a nearly empty one on the right. */}
              <circle cx="50" cy="24" r="23" fill="#5b3a29" />
              <circle cx="170" cy="24" r="18" fill="#5b3a29" />
              <rect x="82" y="10" width="56" height="28" rx="3" fill="#2a2a2a" stroke="#525252" />
              <Reel x={50} playing={track.playing} />
              <Reel x={170} playing={track.playing} />
            </svg>
          </div>

          <div className="bg-[#121212] text-sm [--link:#1ed760]">
            {player?.url !== track.url && (
              <div className="flex min-h-11 items-center gap-2 px-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/spotify-icon.svg" alt="Spotify" width={22} height={21} />
                {track.url && (
                  <>
                    <a href={track.url} rel="noopener" className={`${link} py-2 font-semibold`}>
                      Open Spotify<span className="sr-only">: {track.title}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => track.url && playHere(track.url, track.title)}
                      className="ml-auto flex min-h-8 items-center gap-1.5 rounded-full bg-[#1ed760] px-3 font-semibold text-black hover:brightness-110"
                    >
                      <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                        <path d="M0 0l10 6-10 6z" fill="currentColor" />
                      </svg>
                      Play here<span className="sr-only">: {track.title}</span>
                    </button>
                  </>
                )}
              </div>
            )}
            {/* Spotify's own player, loaded only once asked for. It plays a preview or the full song, as Spotify decides. */}
            {player && (
              <iframe
                ref={playerFrame}
                src={`https://open.spotify.com/embed${new URL(player.url).pathname}`}
                title={`Spotify player: ${player.title}`}
                allow="autoplay; encrypted-media"
                height={80}
                className="block w-full scheme-light"
              />
            )}
          </div>
        </div>

        {/* The raised edge where the tape meets the player. */}
        <svg viewBox="0 0 240 26" aria-hidden="true" className="mx-auto mt-2 block w-4/5">
          <path d="M10 0h220l10 26H0z" fill="#2a2a2a" stroke="#5a5a5a" />
          {[40, 80, 160, 200].map((x) => (
            <circle key={x} cx={x} cy="14" r={x === 80 || x === 160 ? 3 : 5} fill="#0a0a0a" />
          ))}
        </svg>

        <button
          ref={closeButton}
          type="button"
          aria-label="Fold cassette down to an icon"
          onClick={() => toggle(false)}
          className="absolute right-5 top-4 grid size-9 place-items-center rounded-md text-neutral-700 [--link:#14532d] hover:text-neutral-900"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
