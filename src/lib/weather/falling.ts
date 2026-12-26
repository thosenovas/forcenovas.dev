// What the things that fall (src/lib/weather/precipitation.ts, and the snow and ice it
// brings in) are told about where they're falling.

/** A panel on the page that things land on: a tile, mostly. */
export interface Surface {
	el: Element;
	left: number;
	right: number;
	top: number;
	bottom: number;
	prevTop: number;
	prevLeft: number;
	/** Dropped from the page (a route change, mostly). */
	gone: boolean;
	/** Neither face is available for landings while the tile is turning. */
	turning: boolean;
	/** Inside another surface: what settles on it would show through that one. */
	nested: boolean;
}

/** Throw a piece of the snow or ice on a turning edge into the air. */
export type Scatter = (x: number, y: number, size: number) => void;

export interface SurfaceIndex {
	/** Rebuild the buckets for the surfaces in sight this frame. */
	build(surfaces: Surface[], x: number, w: number): void;
	/** The surfaces whose horizontal extent covers `x`. */
	at(x: number): readonly Surface[];
}

const BUCKET_PX = 128;
const NONE: readonly Surface[] = [];

/** Surfaces in cheap horizontal buckets, so falling particles don't scan every tile. */
export function createSurfaceIndex(): SurfaceIndex {
	const buckets: Surface[][] = [];
	let minX = 0;
	let count = 0;
	return {
		build(surfaces, x, w) {
			minX = x;
			count = Math.max(1, Math.ceil(w / BUCKET_PX));
			while (buckets.length < count) buckets.push([]);
			for (let i = 0; i < count; i++) buckets[i].length = 0;
			const maxX = x + w;
			for (const s of surfaces) {
				if (s.right < x || s.left > maxX) continue;
				let b0 = Math.floor((Math.max(s.left, x) - x) / BUCKET_PX);
				let b1 = Math.floor((Math.min(s.right, maxX) - x) / BUCKET_PX);
				if (b0 < 0) b0 = 0;
				if (b1 >= count) b1 = count - 1;
				for (let b = b0; b <= b1; b++) buckets[b].push(s);
			}
		},
		at(x) {
			const b = Math.floor((x - minX) / BUCKET_PX);
			return b >= 0 && b < count ? buckets[b] : NONE;
		},
	};
}

/** The canvas, in window coordinates, and the air over it this frame. */
export interface Air {
	x: number;
	y: number;
	w: number;
	h: number;
	/** The window's height: speeds and sizes go by it. */
	viewH: number;
	/** Seconds since the last frame, and since the start. */
	dt: number;
	time: number;
	/** The wind right now, gusts and all: km/h, positive to the right. */
	wind: number;
	/** How far the home page's panorama has panned since the last frame. */
	panned: number;
	/** The surfaces in sight. */
	surfaces: Surface[];
	/** Those surfaces, bucketed horizontally for collision tests. */
	index: SurfaceIndex;
	/** A page transition is running: tiles are flying about. */
	busy: boolean;
	/** How light it is, 0 (night) to 1 (day). */
	day: number;
	/**
	 * How much of everything to have, for what the machine can take
	 * (gpu.ts): 1 the full amount, less on a weaker one.
	 */
	plenty: number;
}
