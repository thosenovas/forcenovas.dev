// OKLab: a perceptually uniform colour space. Equal steps in OKLab look like
// equal steps in colour, which makes it the right place to cluster colours,
// measure distances between them and blend from one to another.
// Reference math: Björn Ottosson, https://bottosson.github.io/posts/oklab/

/** Perceptual colour: lightness L (0 = black, 1 = white), a/b chroma axes. */
export type Oklab = readonly [L: number, a: number, b: number];
/** sRGB colour with 0..255 channels. */
export type Rgb = readonly [r: number, g: number, b: number];

type Vec3 = readonly [number, number, number];
type Mat3 = readonly [Vec3, Vec3, Vec3];

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Row-major 3x3 matrix times a column vector.
const applyMatrix = (m: Mat3, v: Vec3): Vec3 => [
	dot(m[0], v),
	dot(m[1], v),
	dot(m[2], v),
];

const mapVec = (f: (v: number) => number, [x, y, z]: Vec3): Vec3 => [
	f(x),
	f(y),
	f(z),
];

const clamp01 = (c: number) => Math.min(1, Math.max(0, c));

// sRGB transfer function: gamma-encoded 0..1 <-> linear light 0..1.
const srgbToLinear = (c: number) =>
	c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const linearToSrgb = (c: number) =>
	c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

// Each direction of the conversion is two matrices with a pointwise curve
// between them:
//
//   linear sRGB --M1--> LMS --cbrt--> LMS' --M2--> OKLab
//   OKLab --M2⁻¹--> LMS' --cube--> LMS --M1⁻¹--> linear sRGB

// linear sRGB -> LMS
const LINEAR_SRGB_TO_LMS: Mat3 = [
	[0.4122214708, 0.5363325363, 0.0514459929],
	[0.2119034982, 0.6806995451, 0.1073969566],
	[0.0883024619, 0.2817188376, 0.6299787005],
];

// cube-rooted LMS -> OKLab
const LMS_TO_OKLAB: Mat3 = [
	[0.2104542553, 0.793617785, -0.0040720468],
	[1.9779984951, -2.428592205, 0.4505937099],
	[0.0259040371, 0.7827717662, -0.808675766],
];

// OKLab -> cube-rooted LMS
const OKLAB_TO_LMS: Mat3 = [
	[1, 0.3963377774, 0.2158037573],
	[1, -0.1055613458, -0.0638541728],
	[1, -0.0894841775, -1.291485548],
];

// LMS -> linear sRGB
const LMS_TO_LINEAR_SRGB: Mat3 = [
	[4.0767416621, -3.3077115913, 0.2309699292],
	[-1.2684380046, 2.6097574011, -0.3413193965],
	[-0.0041960863, -0.7034186147, 1.707614701],
];

/** sRGB 0..255 -> OKLab. */
export function rgbToOklab(r: number, g: number, b: number): Oklab {
	const linear = mapVec((c) => srgbToLinear(c / 255), [r, g, b]);
	const lms = mapVec(Math.cbrt, applyMatrix(LINEAR_SRGB_TO_LMS, linear));
	return applyMatrix(LMS_TO_OKLAB, lms);
}

const oklabToLinear = ([L, a, b]: Oklab): Vec3 => {
	const lms = mapVec((v) => v ** 3, applyMatrix(OKLAB_TO_LMS, [L, a, b]));
	return applyMatrix(LMS_TO_LINEAR_SRGB, lms);
};

const inGamut = (v: Vec3) => v.every((c) => c >= 0 && c <= 1);

const toBytes = (linear: Vec3): Rgb =>
	mapVec((c) => Math.round(linearToSrgb(clamp01(c)) * 255), linear);

/**
 * OKLab -> sRGB 0..255. Colours outside the sRGB gamut lose chroma at the
 * same hue and lightness, instead of having their R/G/B channels clipped
 * (which would shift the hue).
 */
export function oklabToRgb([L, a, b]: Oklab): Rgb {
	const l = clamp01(L);
	const linear = oklabToLinear([l, a, b]);
	if (inGamut(linear)) return toBytes(linear);
	// Binary search for the most chroma that still fits the gamut.
	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 16; i++) {
		const mid = (lo + hi) / 2;
		if (inGamut(oklabToLinear([l, a * mid, b * mid]))) lo = mid;
		else hi = mid;
	}
	return toBytes(oklabToLinear([l, a * lo, b * lo]));
}

/** OKLab -> CSS `rgb(...)` string. */
export function oklabToCss(lab: Oklab): string {
	const [r, g, b] = oklabToRgb(lab);
	return `rgb(${r}, ${g}, ${b})`;
}
