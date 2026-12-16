import { FC, css } from "dreamland/core";
import { getSteam, SteamGame, SteamLive } from "../lib/steam";
import { SteamIcon } from "./SocialIcons";
import { feedStatus, liveFeed } from "./SocialPost";
import { ProgressBar } from "metro-dreamland";
import { wsrvPicture } from "./WsrvPicture";

// The data comes from a repository of its own (LIVE_REPO, in src/lib/steam.ts),
// refreshed every five minutes; the file this site builds with is the
// fallback, so there's no point asking more often than this
const REFRESH_MS = 60_000;

const PROFILE_FALLBACK =
	"https://steamcommunity.com/profiles/76561199401549352/";

// 3.2, 16.4, 2,508: a tenth where there's something after the point, none
// where there isn't (the site is in English, so the thousands are commas)
const num = (n: number) =>
	Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(1);

// one game, as a line of the tile: its own capsule (184×69, so nothing is
// cropped), its name, and the hours it has in the past two weeks and on
// record
function gameRow(g: SteamGame) {
	return (
		<li class="steam-row">
			<a class="steam-game" href={g.url} target="_blank" rel="me">
				<span class="steam-thumb">
					{g.image
						? wsrvPicture(g.image, { alt: "", loading: "lazy" })
						: g.icon
							? wsrvPicture(g.icon, { alt: "", loading: "lazy" })
							: null}
				</span>
				<span class="steam-meta">
					<span class="steam-game-name">{g.name}</span>
					<span class="steam-game-hours">
						{g.hours2Weeks != null ? (
							<>
								<b>{num(g.hours2Weeks)} h</b> past 2 weeks
							</>
						) : null}
						{g.hours != null ? (
							<>
								{g.hours2Weeks != null ? " · " : null}
								{num(g.hours)} h total
							</>
						) : null}
					</span>
				</span>
			</a>
		</li>
	);
}

function SteamCard(this: FC) {
	const { state, onRefresh } = liveFeed<SteamLive>(
		this,
		async (signal, cacheBust) => await getSteam(signal, cacheBust),
		REFRESH_MS
	);

	return (
		<div
			class="livecard steam-card tile on-color c-cobalt"
			data-m-tilt
			data-m-feather
		>
			<p class="livecard-header">
				<span class="livecard-icon">
					<SteamIcon />
				</span>
				<span class="livecard-platform">steam</span>
				<button
					type="button"
					class="livecard-topbtn livecard-refresh"
					class:refreshing={use(state.refreshing)}
					title="refresh"
					aria-label="refresh"
					on:click={onRefresh}
				>
					<span class="material-symbols">refresh</span>
				</button>
				<a
					href={use(state.view).map(
						(v) =>
							(v.kind === "loaded" && v.item.profile?.url) || PROFILE_FALLBACK
					)}
					target="_blank"
					rel="me"
					class="livecard-topbtn"
				>
					<span class="material-symbols">open_in_new</span>
				</a>
				{/* (runs while the card's fetching: runProgressBar, in mount) */}
				<span class="livecard-progress">
					<ProgressBar label="refreshing" />
				</span>
			</p>

			{use(state.view).map((v) => {
				if (v.kind === "loading" || v.kind === "error") return feedStatus(v);
				if (v.kind !== "loaded")
					return <p class="livecard-status">nothing on steam</p>;
				const d = v.item;
				const profile = d.profile;
				if (!profile) return <p class="livecard-status">nothing on steam</p>;

				const playing = d.nowPlaying;
				// the one being played is in the profile's list too: only once
				const same = (g: SteamGame) =>
					playing &&
					(g.appId && playing.appId
						? g.appId === playing.appId
						: g.name === playing.name);
				const recent = (d.recent ?? []).filter((g) => !same(g)).slice(0, 3);
				const total = profile.hours2Weeks;

				return (
					<>
						{recent.length || playing ? (
							<div class="steam-body">
								{recent.length ? (
									<ol class="steam-games">{recent.map((g) => gameRow(g))}</ol>
								) : null}
								{/* the past two weeks, all told — or, while it's
								    in a game, the game instead */}
								<div class="steam-total">
									{playing ? (
										<>
											{playing.cover ? (
												<span class="steam-now-art is-cover">
													{wsrvPicture(playing.cover, {
														alt: "",
														loading: "lazy",
													})}
												</span>
											) : playing.image || playing.icon ? (
												<span class="steam-now-art">
													{wsrvPicture(
														(playing.image || playing.icon) as string,
														{ alt: "", loading: "lazy" }
													)}
												</span>
											) : null}
											<span class="steam-total-kicker">playing now</span>
											<span class="steam-total-game">{playing.name}</span>
										</>
									) : (
										<>
											<span class="steam-total-hours">
												{total != null ? num(total) : "0"}
												<span class="steam-total-unit">h</span>
											</span>
											<span class="steam-total-kicker">past 2 weeks</span>
										</>
									)}
								</div>
							</div>
						) : (
							<p class="livecard-status">
								{profile.private
									? "this steam profile is private"
									: "no games in the past 2 weeks"}
							</p>
						)}
						<p class="steam-profile">
							{profile.avatar
								? wsrvPicture(profile.avatar, {
										class: "steam-avatar",
										alt: "",
										loading: "lazy",
									})
								: null}
							<span class="steam-name">{profile.name}</span>
							{profile.state ? (
								<span class="steam-state">{profile.state}</span>
							) : null}
						</p>
					</>
				);
			})}
		</div>
	);
}

// Styles: .livecard-* are in src/style.css; the tile's own body is here.
SteamCard.style = css`
	.steam-body {
		display: flex;
		align-items: stretch;
		gap: 0.6rem;
		flex: 1;
		min-height: 0;
	}

	.steam-games {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.2rem;
		flex: 1 1 auto;
		min-width: 0;
		min-height: 0;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.steam-game {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.15rem 0.3rem;
		margin: 0 -0.3rem;
		border-radius: 0.25rem;
		color: inherit;
		text-decoration: none !important;
		transition: background-color 0.12s ease;
	}

	.steam-game:hover {
		background: hsla(var(--supertext-hsl), 0.14);
	}

	/* the game's own 184×69 capsule, kept in proportion: the tile never
	   crops it (object-fit: contain also keeps a square icon square, in
	   the same space, when that's all the profile has) */
	.steam-thumb {
		flex: none;
		display: block;
		width: 5.6rem;
		aspect-ratio: 184 / 69;
		overflow: hidden;
		background: rgba(var(--ink), 0.16);
	}

	.steam-thumb img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.steam-meta {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		min-width: 0;
	}

	.steam-game-name {
		color: var(--supertext);
		font-size: 0.92rem;
		font-weight: 600;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.steam-game-hours {
		color: var(--subtext1);
		font-size: 0.72rem;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.steam-game-hours b {
		color: var(--supertext);
		font-weight: 600;
	}

	/* the two weeks' total, on the right: a big figure over its label */
	.steam-total {
		flex: none;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: flex-end;
		text-align: right;
		gap: 0.1rem;
		min-width: 0;
		padding-left: 0.6rem;
		border-left: 1px solid hsla(var(--supertext-hsl), 0.22);
	}

	.steam-total-hours {
		color: var(--supertext);
		font-size: 2rem;
		font-weight: 300;
		line-height: 1;
		white-space: nowrap;
	}

	.steam-total-unit {
		margin-left: 0.1em;
		font-size: 0.55em;
		font-weight: 400;
		color: var(--subtext0);
	}

	.steam-total-kicker {
		color: var(--subtext1);
		font-size: 0.7rem;
		line-height: 1.2;
		white-space: nowrap;
	}

	/* the game it's in, in the same place: its art, then its name over
	   "playing now" */
	.steam-now-art {
		display: block;
		width: 6.2rem;
		aspect-ratio: 184 / 69;
		overflow: hidden;
		margin-bottom: 0.25rem;
		background: rgba(var(--ink), 0.16);
	}

	/* (the library's vertical capsule: 600×900, so it stands tall) */
	.steam-now-art.is-cover {
		width: 5rem;
		aspect-ratio: 2 / 3;
	}

	.steam-now-art img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.steam-total-game {
		color: var(--supertext);
		font-size: 0.92rem;
		font-weight: 600;
		line-height: 1.15;
		max-width: 7rem;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.steam-profile {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: auto 0 0 0;
		padding-top: 0.35rem;
		min-width: 0;
	}

	.steam-avatar {
		flex: none;
		width: 1.35rem;
		height: 1.35rem;
		object-fit: cover;
	}

	.steam-name {
		color: var(--subtext0);
		font-size: 0.8rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.steam-state {
		margin-left: auto;
		color: var(--subtext1);
		font-size: 0.75rem;
		white-space: nowrap;
	}
`;

export default SteamCard;
