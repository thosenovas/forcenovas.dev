// Steam's live tile: the hours of the past two weeks and the games they went
// into. Steam's profile XML has no CORS headers and the site is static, so
// the page can't ask Steam itself: a workflow fetches it (scripts/fetch-steam.mjs)
// and leaves the answer in a file the page reads.
//
// That file lives in a repository of its own (see LIVE_REPO), refreshed every
// five minutes, so the commits don't pile up in this one and Pages isn't
// rebuilt for each: raw files come with CORS open. The copy this repository
// builds with (/live/steam.json, .github/workflows/live.yml) is the fallback
// for when that repository can't be reached.

export interface SteamGame {
	appId: number | null;
	name: string;
	url: string;
	/** the 184×69 capsule, through wsrv.nl like the rest of the site's pictures */
	image: string | null;
	/** the square community icon, for when there's no capsule */
	icon: string | null;
	/** the library's vertical capsule (600×900); the game being played only */
	cover?: string | null;
	/** hours on record (the games list only; the one being played has none) */
	hours?: number | null;
	/** hours in the past two weeks (the games list only) */
	hours2Weeks?: number | null;
}

export interface SteamProfile {
	id64: string | null;
	name: string | null;
	url: string;
	avatar: string | null;
	/** onlineState: "online", "offline", "in-game"… */
	state: string | null;
	stateMessage: string | null;
	memberSince: string | null;
	/** hours past two weeks, all games together */
	hours2Weeks: number | null;
	private: boolean;
}

export interface SteamLive {
	/** when the data last changed (not when it was last fetched) */
	fetchedAt: string | null;
	profile: SteamProfile | null;
	nowPlaying: SteamGame | null;
	/** the games of the past two weeks, latest first (three of them) */
	recent: SteamGame[];
}

// the data repository, and the file in it
const LIVE_REPO = "thosenovas/steam-live";
const REMOTE = `https://raw.githubusercontent.com/${LIVE_REPO}/main/steam.json`;
// the copy this site builds with, for when the repository above doesn't answer
const LOCAL = "/live/steam.json";

const readJson = async (
	url: string,
	signal?: AbortSignal,
	cacheBust?: boolean
) => {
	const res = await fetch(
		url +
			(cacheBust ? (url.includes("?") ? "&" : "?") + "_=" + Date.now() : ""),
		{ signal, cache: cacheBust ? "no-store" : "default" }
	);
	if (!res.ok) throw new Error(`http_${res.status}`);
	return (await res.json()) as SteamLive;
};

export const getSteam = async (signal?: AbortSignal, cacheBust?: boolean) => {
	try {
		return await readJson(REMOTE, signal, cacheBust);
	} catch (e) {
		// (an abort is the card's own doing, and isn't a reason to fall back)
		if (signal?.aborted) throw e;
		return await readJson(LOCAL, signal, cacheBust);
	}
};
