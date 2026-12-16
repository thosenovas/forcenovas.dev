// A Metro icon name (scripts/icon-font) and one of metro-dreamland's tile
// colours ("cobalt", "teal", ...: "colours" in its metro.css)
export type ProjectGlyph = { icon: string; color: string };

export class ProjectCardDetails {
	assetName: string | undefined;
	title: string;
	blurb: string;
	startYear: number;
	endYear?: number;
	largeDesc: string;
	links?: { name: string; url: string; icon?: string }[];
	hasHighRes: boolean;
	featured?: boolean;
	featuredPosition?: number | undefined;
	lastPathComponent: string;
	agentDriven: boolean;
	/** Its icon view: a glyph on a tile colour (every project has one) */
	glyph: ProjectGlyph;

	constructor(
		assetName: string | undefined,
		title: string,
		blurb: string,
		largeDesc: string | undefined,
		startYear: number,
		endYear?: number,
		links?: { name: string; url: string; icon?: string }[],
		hasHighRes: boolean = false,
		featured?: boolean,
		featuredPosition?: number | undefined,
		lastPathComponent?: string,
		agentDriven: boolean = false,
		glyph: ProjectGlyph = { icon: "code", color: "steel" }
	) {
		this.assetName = assetName;
		this.title = title;
		this.blurb = blurb;
		this.startYear = startYear;
		this.endYear = endYear;
		this.largeDesc = largeDesc || blurb;
		this.links = links;
		this.hasHighRes = hasHighRes;
		this.featured = featured;
		this.featuredPosition = featuredPosition;
		this.lastPathComponent =
			lastPathComponent ||
			title
				.toLowerCase()
				.replace(/\s+/g, "-")
				.replace(/[^\w-]/g, "");
		this.agentDriven = agentDriven;
		this.glyph = glyph;
	}

	/**
	 * Returns the path to the low-resolution thumbnail in /project-thumbnails.
	 * Returns undefined if no asset is associated with this project.
	 */
	getThumbnailPath(): string | undefined {
		if (!this.assetName) return undefined;
		return `/project-thumbnails/${this.assetName}`;
	}

	/**
	 * Returns the path to the high-resolution image in /project-images.
	 * Falls back to the thumbnail path if no high-res asset exists.
	 * Returns undefined if no asset is associated with this project.
	 */
	getImagePath(): string | undefined {
		if (!this.assetName) return undefined;
		if (!this.hasHighRes) return this.getThumbnailPath();
		return `/project-images/${this.assetName}`;
	}
}

// Add projects here. Each entry is a ProjectCardDetails:
//
// new ProjectCardDetails(
//   "thumbnail.webp",          // asset in /public/project-thumbnails (or undefined)
//   "Title",
//   "Short blurb",
//   "Longer description for the project page",
//   2026,                      // start year
//   undefined,                 // end year (undefined = present)
//   [{ name: "GitHub", url: "https://github.com/you/repo", icon: "code" }],
//   false,                     // hasHighRes (looks in /public/project-images)
//   true,                      // featured
//   1,                         // featuredPosition
//   undefined,                 // lastPathComponent (slug; derived from title if omitted)
//   false,                     // agentDriven
//   { icon: "code", color: "steel" }
// )
export const projects: ProjectCardDetails[] = [];
