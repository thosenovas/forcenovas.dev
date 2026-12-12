// Steam's live tile: the hours of the past two weeks and the games they went
// into. The data is a file the site's own workflow leaves behind
// (scripts/fetch-steam.mjs, run by .github/workflows/live.yml): Steam's
// profile XML has no CORS headers, and the site is static, so the page can't
// ask Steam itself.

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

export const getSteam = async (signal?: AbortSignal, cacheBust?: boolean) => {
	const url = "/live/steam.json" + (cacheBust ? "?_=" + Date.now() : "");
	const res = await fetch(url, {
		signal,
		cache: cacheBust ? "no-store" : "default",
	});
	if (!res.ok) throw new Error(`http_${res.status}`);
	return (await res.json()) as SteamLive;
};
