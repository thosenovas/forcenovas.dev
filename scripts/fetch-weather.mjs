// The weather over the page: Minsk's, from OpenWeather, left in
// public/live/weather.json for src/lib/weather (and for the weather page).
// Run by .github/workflows/live.yml, and by the data repository's own
// workflow every hour: the page can't ask OpenWeather itself without giving
// every visitor the key, and the site is static, so the answer is fetched
// here and read from raw.githubusercontent (CORS is open there).
//
//   OPENWEATHER_API_KEY=... node scripts/fetch-weather.mjs
//
// Without a key it asks Open-Meteo instead, which needs none (the free
// OpenWeather key is easy to lose, and a sky that stops moving is worse
// than one drawn from another model). Set WEATHER_OUT to write somewhere
// else (the data repository keeps weather.json at its root):
//
//   WEATHER_OUT=weather.json node scripts/fetch-weather.mjs
//
// The file is only rewritten when the weather changes, so the workflow's
// commits are the weather's, not the clock's. If anything fails it's left
// as it was: the page keeps the last good answer.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve(
	dirname(fileURLToPath(import.meta.url)),
	process.env.WEATHER_OUT || "../public/live/weather.json"
);

// Minsk. (Overridable, though nothing else does.)
const LAT = Number(process.env.WEATHER_LAT || 53.9006);
const LON = Number(process.env.WEATHER_LON || 27.559);
const TZ = process.env.WEATHER_TZ || "Europe/Minsk";
const PLACE = process.env.WEATHER_PLACE || "Minsk";
const REGION = process.env.WEATHER_REGION || "Belarus";

const KEY = (process.env.OPENWEATHER_API_KEY || "").trim();
const UA = "forcenovas.dev weather (+https://forcenovas.dev)";

const get = async (url) => {
	const res = await fetch(url, { headers: { "User-Agent": UA } });
	if (!res.ok) throw new Error(`${new URL(url).host}: http_${res.status}`);
	return res.json();
};

const round = (n, places = 1) =>
	n == null || !Number.isFinite(n)
		? null
		: Math.round(n * 10 ** places) / 10 ** places;

const POINTS = [
	"N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
	"S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
];
const compass = (deg) =>
	deg == null || !Number.isFinite(deg)
		? null
		: POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];

const pad = (n) => String(n).padStart(2, "0");
const offsetOf = (seconds) =>
	`${seconds >= 0 ? "+" : "-"}${pad(Math.floor(Math.abs(seconds) / 3600))}:${pad(
		Math.floor((Math.abs(seconds) % 3600) / 60)
	)}`;
// a Unix time, as the wall clock of the place, with its offset: the page
// shows these in the place's time, not the reader's
const localIso = (unix, offset) =>
	new Date((unix + offset) * 1000).toISOString().slice(0, 19) + offsetOf(offset);

const weekday = (date) =>
	new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: TZ })
		.format(new Date(`${date}T12:00:00Z`))
		.toLowerCase();

// ---------------------------------------------------------------------------
// The weather, in the words the page's glyphs and sky already know
// (src/components/WeatherGlyph.tsx, src/lib/weather/index.ts): a kind, how
// hard, and a short phrase. OpenWeather's own descriptions are kept where
// they fit ("light rain", "overcast clouds"), since the sky reads them too.
// ---------------------------------------------------------------------------

const cap = (text) => {
	const t = (text || "").trim();
	return t ? t[0].toUpperCase() + t.slice(1) : "";
};

function fromOpenWeather(id, description) {
	const words = cap(description);
	if (id >= 200 && id < 300)
		return {
			kind: "thunderstorm",
			intensity: [202, 212, 221, 232].includes(id) ? "heavy" : "moderate",
			words: words || "Thunderstorm",
		};
	if (id >= 300 && id < 400)
		return { kind: "rain", intensity: "light", words: words || "Drizzle" };
	if (id === 511) return { kind: "ice", intensity: "moderate", words: "Freezing Rain" };
	if (id >= 500 && id < 600)
		return {
			kind: "rain",
			intensity: [500, 520].includes(id)
				? "light"
				: [501, 521].includes(id)
					? "moderate"
					: "heavy",
			words: words || "Rain",
		};
	if (id >= 600 && id < 700) {
		if ([611, 612, 613, 615, 616].includes(id))
			return { kind: "mixed", intensity: "moderate", words: words || "Sleet" };
		return {
			kind: "snow",
			intensity: [600, 620].includes(id)
				? "light"
				: [601, 621].includes(id)
					? "moderate"
					: "heavy",
			words: words || "Snow",
		};
	}
	if (id >= 700 && id < 800) {
		if (id === 781) return { kind: "thunderstorm", intensity: "heavy", words: "Tornado" };
		if (id === 771) return { kind: "cloudy", intensity: null, words: "Squall" };
		return { kind: "fog", intensity: null, words: words || "Fog" };
	}
	if (id === 800) return { kind: "clear", intensity: null, words: "Clear" };
	if (id === 801) return { kind: "clear", intensity: null, words: "A few clouds" };
	if (id === 802) return { kind: "cloudy", intensity: null, words: "Partly cloudy" };
	if (id === 803) return { kind: "cloudy", intensity: null, words: "Mostly cloudy" };
	if (id === 804) return { kind: "cloudy", intensity: null, words: "Overcast" };
	return { kind: "cloudy", intensity: null, words: words || "Cloudy" };
}

// WMO codes, as Open-Meteo has them
function fromWmo(code) {
	const rain = (light, moderate, heavy) =>
		code === light ? "light" : code === moderate ? "moderate" : "heavy";
	switch (code) {
		case 0:
			return { kind: "clear", intensity: null, words: "Clear" };
		case 1:
			return { kind: "clear", intensity: null, words: "Mainly clear" };
		case 2:
			return { kind: "cloudy", intensity: null, words: "Partly cloudy" };
		case 3:
			return { kind: "cloudy", intensity: null, words: "Overcast" };
		case 45:
		case 48:
			return { kind: "fog", intensity: null, words: "Fog" };
		case 51:
		case 53:
		case 55:
			return {
				kind: "rain",
				intensity: rain(51, 53, 55),
				words: code === 51 ? "Light drizzle" : "Drizzle",
			};
		case 56:
		case 57:
			return { kind: "ice", intensity: "light", words: "Freezing Drizzle" };
		case 61:
		case 63:
		case 65:
			return {
				kind: "rain",
				intensity: rain(61, 63, 65),
				words: code === 61 ? "Light rain" : code === 63 ? "Rain" : "Heavy rain",
			};
		case 66:
		case 67:
			return { kind: "ice", intensity: rain(66, 66, 67), words: "Freezing Rain" };
		case 71:
		case 73:
		case 75:
			return {
				kind: "snow",
				intensity: rain(71, 73, 75),
				words: code === 71 ? "Light snow" : code === 73 ? "Snow" : "Heavy snow",
			};
		case 77:
			return { kind: "snow", intensity: "light", words: "Snow grains" };
		case 80:
		case 81:
		case 82:
			return {
				kind: "rain",
				intensity: rain(80, 81, 82),
				words: code === 82 ? "Heavy showers" : "Showers",
			};
		case 85:
		case 86:
			return {
				kind: "snow",
				intensity: code === 85 ? "light" : "heavy",
				words: "Snow showers",
			};
		case 95:
			return { kind: "thunderstorm", intensity: "moderate", words: "Thunderstorm" };
		case 96:
		case 99:
			return { kind: "thunderstorm", intensity: "heavy", words: "Thunderstorm with hail" };
		default:
			return { kind: "cloudy", intensity: null, words: "Cloudy" };
	}
}

// ---------------------------------------------------------------------------
// The two providers, both into the shape src/lib/siteapi.ts's
// WeatherResponse has (what the page was built around).
// ---------------------------------------------------------------------------

const payload = ({ url, ...data }) => ({
	...data,
	location: { id: "minsk", name: PLACE, region: REGION, url },
	warnings: [],
});

async function fetchOpenWeather() {
	const query = new URLSearchParams({
		lat: String(LAT),
		lon: String(LON),
		units: "metric",
		lang: "en",
		appid: KEY,
	});
	const base = "https://api.openweathermap.org/data/2.5";
	const [now, forecast] = await Promise.all([
		get(`${base}/weather?${query}`),
		get(`${base}/forecast?${query}`),
	]);
	const offset = now.timezone ?? 0;
	const iso = (unix) => localIso(unix, offset);

	const wind = (w) => ({
		speed: round(w?.speed * 3.6),
		gust: w?.gust != null ? round(w.gust * 3.6) : null,
		bearing: w?.deg ?? null,
		direction: compass(w?.deg),
	});
	const at = (entry) => {
		const d = fromOpenWeather(entry.weather[0]?.id, entry.weather[0]?.description);
		return {
			time: iso(entry.dt),
			condition: d.words,
			iconCode: null,
			kind: d.kind,
			intensity: d.intensity,
			temperature: round(entry.main.temp),
			precipChance: entry.pop != null ? Math.round(entry.pop * 100) : null,
			wind: wind(entry.wind),
		};
	};

	const here = fromOpenWeather(now.weather[0]?.id, now.weather[0]?.description);
	const current = {
		observedAt: iso(now.dt),
		station: null,
		condition: here.words,
		iconCode: null,
		kind: here.kind,
		intensity: here.intensity,
		temperature: round(now.main.temp),
		feelsLike: round(now.main.feels_like),
		humidity: now.main.humidity ?? null,
		dewpoint: null,
		pressure: round(now.main.pressure / 10), // hPa -> kPa, as the page shows it
		visibility: now.visibility != null ? round(now.visibility / 1000) : null,
		wind: wind(now.wind),
	};

	const nowSec = Date.now() / 1000;
	const hourly = forecast.list
		.filter((entry) => entry.dt >= nowSec - 3600)
		.slice(0, 12)
		.map(at);

	// The days ahead: OpenWeather's three-hour steps, gathered by the date
	// they fall on in Minsk, a day and the night after it.
	const days = new Map();
	for (const entry of forecast.list) {
		const date = iso(entry.dt).slice(0, 10);
		if (!days.has(date))
			days.set(date, { temps: [], pops: [], kinds: [] });
		const day = days.get(date);
		day.temps.push(entry.main.temp);
		day.pops.push(entry.pop ?? 0);
		day.kinds.push(
			fromOpenWeather(entry.weather[0]?.id, entry.weather[0]?.description)
		);
	}
	const rank = { thunderstorm: 6, ice: 5, mixed: 4, snow: 3, rain: 3, fog: 2, cloudy: 1, clear: 0 };
	const daily = [];
	let first = true;
	for (const [date, day] of days) {
		const name = weekday(date);
		const worst = day.kinds
			.slice()
			.sort((a, b) => (rank[b.kind] ?? 0) - (rank[a.kind] ?? 0))[0];
		const chance = Math.round(Math.max(...day.pops) * 100);
		daily.push({
			name,
			night: false,
			summary: worst.words,
			iconCode: null,
			kind: worst.kind,
			intensity: worst.intensity,
			temperature: round(Math.max(...day.temps)),
			precipChance: chance,
		});
		daily.push({
			name: first ? "tonight" : `${name} night`,
			night: true,
			summary: worst.words,
			iconCode: null,
			kind: worst.kind,
			intensity: worst.intensity,
			temperature: round(Math.min(...day.temps)),
			precipChance: chance,
		});
		first = false;
	}

	return payload({
		source: "openweather",
		url: now.id
			? `https://openweathermap.org/city/${now.id}`
			: `https://openweathermap.org/find?q=${encodeURIComponent(PLACE)}`,
		attribution: "Weather data by OpenWeather",
		updatedAt: iso(now.dt),
		current,
		sun: {
			sunrise: now.sys?.sunrise != null ? iso(now.sys.sunrise) : null,
			sunset: now.sys?.sunset != null ? iso(now.sys.sunset) : null,
		},
		hourly,
		daily,
		thunderstorm:
			current.kind === "thunderstorm" ||
			hourly.slice(0, 6).some((h) => h.kind === "thunderstorm"),
	});
}

async function fetchOpenMeteo() {
	const url = new URL("https://api.open-meteo.com/v1/forecast");
	const params = {
		latitude: String(LAT),
		longitude: String(LON),
		current:
			"temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_gusts_10m,wind_direction_10m",
		hourly:
			"temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m",
		daily:
			"weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
		timezone: TZ,
		timeformat: "unixtime",
		forecast_days: "7",
		wind_speed_unit: "kmh",
	};
	for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
	const data = await get(url.toString());
	const offset = data.utc_offset_seconds ?? 0;
	const iso = (unix) => localIso(unix, offset);
	const wind = (speed, gust, deg) => ({
		speed: round(speed),
		gust: round(gust),
		bearing: deg ?? null,
		direction: compass(deg),
	});

	const here = fromWmo(data.current.weather_code);
	const current = {
		observedAt: iso(data.current.time),
		station: null,
		condition: here.words,
		iconCode: null,
		kind: here.kind,
		intensity: here.intensity,
		temperature: round(data.current.temperature_2m),
		feelsLike: round(data.current.apparent_temperature),
		humidity: data.current.relative_humidity_2m ?? null,
		dewpoint: null,
		pressure: round(data.current.pressure_msl / 10),
		visibility: null,
		wind: wind(
			data.current.wind_speed_10m,
			data.current.wind_gusts_10m,
			data.current.wind_direction_10m
		),
	};

	const nowSec = Date.now() / 1000;
	const hourly = [];
	for (let i = 0; i < data.hourly.time.length; i++) {
		const time = data.hourly.time[i];
		if (time < nowSec - 3600) continue;
		const d = fromWmo(data.hourly.weather_code[i]);
		hourly.push({
			time: iso(time),
			condition: d.words,
			iconCode: null,
			kind: d.kind,
			intensity: d.intensity,
			temperature: round(data.hourly.temperature_2m[i]),
			precipChance:
				data.hourly.precipitation_probability[i] != null
					? Math.round(data.hourly.precipitation_probability[i])
					: null,
			wind: wind(
				data.hourly.wind_speed_10m[i],
				data.hourly.wind_gusts_10m[i],
				data.hourly.wind_direction_10m[i]
			),
		});
		if (hourly.length === 12) break;
	}

	const daily = [];
	for (let i = 0; i < data.daily.time.length; i++) {
		const d = fromWmo(data.daily.weather_code[i]);
		const name = weekday(iso(data.daily.time[i]).slice(0, 10));
		const chance =
			data.daily.precipitation_probability_max[i] != null
				? Math.round(data.daily.precipitation_probability_max[i])
				: null;
		daily.push({
			name,
			night: false,
			summary: d.words,
			iconCode: null,
			kind: d.kind,
			intensity: d.intensity,
			temperature: round(data.daily.temperature_2m_max[i]),
			precipChance: chance,
		});
		daily.push({
			name: i === 0 ? "tonight" : `${name} night`,
			night: true,
			summary: d.words,
			iconCode: null,
			kind: d.kind,
			intensity: d.intensity,
			temperature: round(data.daily.temperature_2m_min[i]),
			precipChance: chance,
		});
	}

	return payload({
		source: "open-meteo",
		url: `https://open-meteo.com/en/docs#latitude=${LAT}&longitude=${LON}`,
		attribution: "Weather data by Open-Meteo",
		updatedAt: iso(data.current.time),
		current,
		sun: {
			sunrise: data.daily.sunrise?.[0] != null ? iso(data.daily.sunrise[0]) : null,
			sunset: data.daily.sunset?.[0] != null ? iso(data.daily.sunset[0]) : null,
		},
		hourly,
		daily,
		thunderstorm:
			current.kind === "thunderstorm" ||
			hourly.slice(0, 6).some((h) => h.kind === "thunderstorm"),
	});
}

// ---------------------------------------------------------------------------

const canonical = (data) =>
	JSON.stringify(
		Object.fromEntries(Object.entries(data).filter(([key]) => key !== "fetchedAt"))
	);

let weather;
try {
	if (KEY) {
		weather = await fetchOpenWeather();
		console.log("weather: openweather");
	} else {
		weather = await fetchOpenMeteo();
		console.log("weather: open-meteo (no OPENWEATHER_API_KEY)");
	}
} catch (error) {
	// (a key that's expired, or one service down: the other still answers)
	console.error(`weather: ${error.message}`);
	if (KEY) {
		weather = await fetchOpenMeteo();
		console.log("weather: open-meteo (openweather failed)");
	} else throw error;
}

const previous = await readFile(OUT, "utf-8")
	.then((text) => JSON.parse(text))
	.catch(() => null);

if (previous && canonical(previous) === canonical(weather)) {
	console.log("weather: unchanged");
} else {
	await mkdir(dirname(OUT), { recursive: true });
	await writeFile(
		OUT,
		JSON.stringify({ fetchedAt: new Date().toISOString(), ...weather }, null, "\t") + "\n"
	);
	console.log(`weather: written to ${OUT}`);
}
