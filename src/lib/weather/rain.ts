// Compatibility entry point. The shared weather loop now lives in
// precipitation.ts, but keep the old import working for callers that still
// start it as rain.
export {
	startPrecipitation,
	startPrecipitation as startRain,
} from "./precipitation";
