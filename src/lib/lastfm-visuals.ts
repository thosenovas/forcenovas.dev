// Waveform geometry and album-art colours used by the Last.fm card.
// Kept separate from the component so UI code does not contain image maths.

// Number of bars in the preview waveform. On narrow waveforms only every
// 2nd/4th one is shown (fitWave sets data-wave-step).
export const WAVE_BARS = 72;

// Loading sweep: when the crest reaches bar i (s). The crest travels an
// ease-in-out-quart path that starts and ends a little past the waveform
// (WAVE_SWEEP_OVERSHOOT of its width each side), so the bars see it
// accelerate out of the left and decelerate into the right, ~3.5x faster
// in the middle, without the near-standstill at the very ends of the curve
// (which left a lone bar hanging at the edge).
const WAVE_SWEEP_S = 0.8; // left edge to right edge
const WAVE_SWEEP_OVERSHOOT = 0.1;
const quartInOutInverse = (x: number) =>
	x < 0.5 ? Math.pow(x / 8, 1 / 4) : 1 - Math.pow(2 * (1 - x), 1 / 4) / 2;
export function sweepDelay(i: number): string {
	const o = WAVE_SWEEP_OVERSHOOT;
	const u = (x: number) => (x + o) / (1 + 2 * o);
	const t0 = quartInOutInverse(u(0));
	const t1 = quartInOutInverse(u(1));
	const t = quartInOutInverse(u(i / (WAVE_BARS - 1)));
	return (((t - t0) / (t1 - t0)) * WAVE_SWEEP_S).toFixed(3);
}

// Stand-in waveform shown before a preview has been downloaded: a seeded
// random walk, so a given track always gets the same shape.
export function placeholderPeaks(seed: string, n: number): number[] {
	let h = 2166136261;
	for (let i = 0; i < seed.length; i++) {
		h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
	}
	const rand = () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
	const out: number[] = [];
	let v = 0.5;
	for (let i = 0; i < n; i++) {
		v = Math.min(0.85, Math.max(0.2, v + (rand() - 0.5) * 0.35));
		out.push(v * (0.75 + rand() * 0.25));
	}
	return out;
}

// Each bar is the loudest ~25ms window inside it, scaled between the 5th
// percentile and the max. Plain per-bar RMS comes out as a flat block on
// modern, heavily compressed masters; short windows catch the transients
// (drums etc.) that give a SoundCloud-style waveform its texture.
export function computePeaks(buf: AudioBuffer, n: number): number[] {
	const channels = Array.from({ length: buf.numberOfChannels }, (_, c) =>
		buf.getChannelData(c)
	);
	const size = Math.floor(buf.length / n);
	const win = Math.max(1, Math.round(buf.sampleRate * 0.025));
	const step = 2; // every other sample is plenty at this resolution
	const raw: number[] = [];
	for (let i = 0; i < n; i++) {
		let loudest = 0;
		for (let w = i * size; w + win <= (i + 1) * size; w += win) {
			let sum = 0;
			for (const data of channels) {
				for (let j = w; j < w + win; j += step) sum += data[j] * data[j];
			}
			loudest = Math.max(loudest, sum / ((win / step) * channels.length));
		}
		raw.push(Math.sqrt(loudest));
	}
	const sorted = [...raw].sort((a, b) => a - b);
	const lo = sorted[Math.floor(n * 0.05)];
	const hi = sorted[n - 1] || 1;
	return raw.map((v) => {
		const t = hi > lo ? (v - lo) / (hi - lo) : 1;
		return Math.pow(Math.min(1, Math.max(0.12, 0.15 + 0.85 * t)), 1.2);
	});
}

// ---- Album art palette -------------------------------------------------
// The waveform is tinted with a gradient of the cover's colours, like the
// Dynamic Island's music visualiser: a few distinct colours (not just the
// dominant one), laid out left to right in the order they sit in the art,
// and pushed bright and vivid so they glow against the dark card.

type Lab = [number, number, number];

const srgbToLinear = (c: number) =>
	c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const linearToSrgb = (c: number) =>
	c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

// OKLab: perceptually even, so clustering, distances and the gradient
// in between colours all behave the way they look
function toOklab(r: number, g: number, b: number): Lab {
	const R = srgbToLinear(r / 255);
	const G = srgbToLinear(g / 255);
	const B = srgbToLinear(b / 255);
	const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
	const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
	const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
}

function oklabToRgb([L, a, b]: Lab): string {
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const ch = (v: number) =>
		Math.round(Math.min(1, Math.max(0, linearToSrgb(v))) * 255);
	return `rgb(${ch(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)}, ${ch(
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
	)}, ${ch(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)})`;
}

const labDist = (p: Lab, q: Lab) =>
	Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

export const PALETTE_SIZE = 32; // px, the art is sampled at this size
const PALETTE_K = 8; // clusters; up to PALETTE_MAX of them are kept
const PALETTE_MAX = 4;
const PALETTE_MAX_GREYS = 2;
const GREY_CHROMA = 0.035; // OKLab chroma below this reads as grey

// k-means over the pixels, then keep the clusters that are big and/or
// vivid, skipping near-duplicates. Returns the colours ordered by where
// they sit in the art, left to right.
export function extractPalette(px: Uint8ClampedArray, size: number): Lab[] {
	const pts: Lab[] = [];
	const xs: number[] = [];
	for (let i = 0; i < px.length; i += 4) {
		if (px[i + 3] < 128) continue;
		pts.push(toOklab(px[i], px[i + 1], px[i + 2]));
		xs.push(((i / 4) % size) / (size - 1));
	}
	if (!pts.length) return [];

	// farthest-point seeding: deterministic, and finds small accent colours
	// that random seeding tends to miss
	const centres: Lab[] = [pts[0]];
	while (centres.length < PALETTE_K) {
		let best = 0;
		let bestD = -1;
		for (let i = 0; i < pts.length; i++) {
			let d = Infinity;
			for (const c of centres) d = Math.min(d, labDist(pts[i], c));
			if (d > bestD) [best, bestD] = [i, d];
		}
		if (bestD < 0.02) break; // the art just doesn't have that many colours
		centres.push(pts[best]);
	}

	const assign = new Uint8Array(pts.length);
	for (let iter = 0; iter < 8; iter++) {
		for (let i = 0; i < pts.length; i++) {
			let best = 0;
			for (let c = 1; c < centres.length; c++) {
				if (labDist(pts[i], centres[c]) < labDist(pts[i], centres[best]))
					best = c;
			}
			assign[i] = best;
		}
		const sums = centres.map(() => [0, 0, 0, 0]);
		for (let i = 0; i < pts.length; i++) {
			const s = sums[assign[i]];
			s[0] += pts[i][0];
			s[1] += pts[i][1];
			s[2] += pts[i][2];
			s[3]++;
		}
		sums.forEach((s, c) => {
			if (s[3]) centres[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
		});
	}

	const clusters = centres.map((lab) => ({ lab, n: 0, x: 0, score: 0 }));
	for (let i = 0; i < pts.length; i++) {
		clusters[assign[i]].n++;
		clusters[assign[i]].x += xs[i];
	}
	for (const c of clusters) {
		if (!c.n) continue;
		c.x /= c.n;
		const vivid = Math.min(1, Math.hypot(c.lab[1], c.lab[2]) / 0.1);
		// near-black and near-white areas (borders, backgrounds) make dull bars
		const tone = c.lab[0] < 0.2 || c.lab[0] > 0.95 ? 0.3 : 1;
		// sqrt: a small splash of strong colour (the thing you remember about
		// a cover) can beat a big plain area, like the Island does
		c.score = Math.sqrt(c.n / pts.length) * (0.12 + vivid) * tone;
	}
	clusters.sort((p, q) => q.score - p.score);

	const picked: typeof clusters = [];
	let greys = 0;
	for (const c of clusters) {
		if (!c.n || picked.length >= PALETTE_MAX) continue;
		if (picked.some((p) => labDist(p.lab, c.lab) < 0.1)) continue;
		const grey = Math.hypot(c.lab[1], c.lab[2]) < GREY_CHROMA;
		if (grey && greys >= PALETTE_MAX_GREYS) continue;
		greys += grey ? 1 : 0;
		picked.push(c);
	}
	return picked.sort((p, q) => p.x - q.x).map((c) => c.lab);
}

// Brighten and saturate a palette colour so it reads on the dark card,
// keeping its hue. Greys stay grey (a monochrome cover gets a monochrome
// waveform).
function glow([L, a, b]: Lab): Lab {
	const chroma = Math.hypot(a, b);
	const boost = chroma < 0.02 ? 1 : Math.min(1.35, 0.17 / chroma);
	return [Math.min(0.9, Math.max(0.72, L * 0.6 + 0.4)), a * boost, b * boost];
}

// One colour per bar, interpolating between the palette's stops (evenly
// spread) in OKLab.
export function paletteGradient(palette: Lab[], n: number): string[] {
	const stops = palette.map(glow);
	// a single colour still gets some movement: a lighter and a deeper end
	if (stops.length === 1) {
		const [L, a, b] = stops[0];
		stops.splice(
			0,
			1,
			[Math.min(0.92, L + 0.08), a * 0.8, b * 0.8],
			[L - 0.08, a * 1.15, b * 1.15]
		);
	}
	const out: string[] = [];
	for (let i = 0; i < n; i++) {
		const t = (i / (n - 1)) * (stops.length - 1);
		const k = Math.min(stops.length - 2, Math.floor(t));
		const f = t - k;
		const p = stops[k];
		const q = stops[k + 1];
		out.push(
			oklabToRgb([
				p[0] + (q[0] - p[0]) * f,
				p[1] + (q[1] - p[1]) * f,
				p[2] + (q[2] - p[2]) * f,
			])
		);
	}
	return out;
}

// The cover's colour for the tile itself: the palette's hue and chroma,
// with the lightness pinned to a range dark enough for the card's white ink
// to keep its contrast whatever the artwork is.
export function tileTint(palette: Lab[]): string | null {
	if (!palette.length) return null;
	let L = 0;
	let a = 0;
	let b = 0;
	let weight = 0;
	for (const [l, aa, bb] of palette) {
		// vivid clusters say more about the cover than big grey areas
		const w = 1 + Math.min(3, Math.hypot(aa, bb) / 0.05);
		L += l * w;
		a += aa * w;
		b += bb * w;
		weight += w;
	}
	L /= weight;
	a /= weight;
	b /= weight;
	const chroma = Math.hypot(a, b);
	// keep the hue, lift the chroma enough for the mix to show, and pin the
	// lightness to a tile-sized range
	const boost = chroma < 0.02 ? 1 : Math.min(2.4, 0.14 / chroma);
	const tint: Lab = [
		Math.min(0.48, Math.max(0.28, L * 0.4 + 0.16)),
		a * boost,
		b * boost,
	];
	return oklabToRgb(tint);
}

// The art comes through wsrv.nl (CORS-enabled), which can hand over a tiny
// copy; for anything else, the canvas downsamples it.
export function smallArtUrl(src: string): string {
	try {
		const u = new URL(src);
		if (u.hostname === "wsrv.nl") {
			u.searchParams.set("w", String(PALETTE_SIZE));
			u.searchParams.set("h", String(PALETTE_SIZE));
		}
		return u.href;
	} catch {
		return src;
	}
}
