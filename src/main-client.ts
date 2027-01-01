import { hydrate } from "dreamland/ssr/client";
import renderApp from "./App";
import { startPrecipitation } from "./lib/weather/precipitation";
import { startSky } from "./lib/weather/sky";
import { startWeather } from "./lib/weather/index";
import { startPageBg } from "./lib/pageBg";
import { startAccent } from "./lib/accent";
import { metroReady, startMetro } from "metro-dreamland";
import { startProjectTiles } from "./lib/projectTiles";
import { setAccent } from "./lib/accent";
// import { force } from "./lib/weather/index"; // uncomment ts and 34th line to get a forced weather
startAccent();
// before hydrating: its popstate listener has to be ahead of the router's
setAccent("crimson");
startMetro({
	outlet: "#app main",
	host: "#app",
	// (behind the home page's panorama: src/lib/pageBg.ts)
	photo: ".page-bg-photo",
	cover: ".page-bg-grain",
	pivots: ["/projects", "/blog", "/siteinfo"],
	// (metro-dreamland's own tiles are flat; this site's are glass, unless
	// someone's said otherwise on the about page. index.html has it in place
	// before the first paint.)
	material: "acrylic",
	// (a flick down the Last.fm card's history that reaches its end stops
	// there, rather than panning the home page: metro-dreamland's wheel
	// latching, which is off unless asked for)
	wheelLatch: true,
});
// (snow is forced on the background only, whatever the real weather is;
// the home weather tile reads the real report via reported() instead — see
// tellWeather in src/pages/Homepage.tsx)
// force(blizzard, null);

const hydrated = hydrate(
	renderApp,
	document.querySelector("#app")!,
	document.head,
	document.querySelector("[dlssr-d]")!
);

startPageBg();
// (the weather first: the sky and the rain both go by it)
startWeather();
startSky();
startPrecipitation();
startProjectTiles();
// (dreamland defers component mounts until hydration finishes; metro's
// entrance waits for the router's mount, so start it once hydration is done)
hydrated.then(() => metroReady());
