// Scrolling can leave the main thread busy with layout and image decodes
// for several frames. Keep falling against the most recent tile positions.
import { createStreaks, type RainFrame } from "./streaks";

interface Geometry {
	edges: RainFrame["edges"];
}

type FrameUpdate = Omit<RainFrame, "edges">;

let ctx: OffscreenCanvasRenderingContext2D;
let frame: RainFrame | null = null;
let pendingEdges: RainFrame["edges"] = [];
let rafId = 0;
const draw = createStreaks();
const step = 1000 / 60;
let last = 0;
let clock = 0;

function tick(now: number) {
	rafId = 0;
	if (!frame || frame.amount <= 0) return;
	rafId = requestAnimationFrame(tick);
	const since = now - clock;
	if (since < step - 2) return;
	clock = now - Math.min(step, Math.max(0, since - step));
	const dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
	last = now;
	const w = Math.round(frame.w * frame.dpr);
	const h = Math.round(frame.h * frame.dpr);
	if (ctx.canvas.width !== w) ctx.canvas.width = w;
	if (ctx.canvas.height !== h) ctx.canvas.height = h;
	ctx.clearRect(0, 0, w, h);
	const hits = draw(ctx, frame, dt);
	if (hits.length) postMessage(hits);
}

function wake() {
	if (rafId) return;
	last = performance.now();
	rafId = requestAnimationFrame(tick);
}

onmessage = ({ data }: MessageEvent<OffscreenCanvas | Geometry | FrameUpdate>) => {
	if (data instanceof OffscreenCanvas) {
		ctx = data.getContext("2d")!;
		return;
	}
	if ("edges" in data) {
		pendingEdges = data.edges;
		if (frame) frame.edges = data.edges;
		return;
	}
	if (!frame) {
		frame = { ...data, edges: pendingEdges };
	} else {
		const edges = frame.edges;
		Object.assign(frame, data);
		frame.edges = edges;
	}
	if (frame.amount > 0) {
		wake();
		return;
	}
	// Rain's off for now: wipe the streaks and stop drawing until it's back.
	if (rafId) cancelAnimationFrame(rafId);
	rafId = 0;
	if (ctx) {
		ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
		// zero dt, zero amount: lets the streak set drop its drops in place
		draw(ctx, frame, 0);
	}
};
