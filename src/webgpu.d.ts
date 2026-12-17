// TypeScript's DOM library has the WebGPU interfaces, but not yet the
// constants or the canvas overload that returns one.

declare var GPUTextureUsage: {
	readonly COPY_SRC: number;
	readonly COPY_DST: number;
	readonly TEXTURE_BINDING: number;
	readonly STORAGE_BINDING: number;
	readonly RENDER_ATTACHMENT: number;
};

declare var GPUBufferUsage: {
	readonly MAP_READ: number;
	readonly MAP_WRITE: number;
	readonly COPY_SRC: number;
	readonly COPY_DST: number;
	readonly INDEX: number;
	readonly VERTEX: number;
	readonly UNIFORM: number;
	readonly STORAGE: number;
	readonly INDIRECT: number;
	readonly QUERY_RESOLVE: number;
};

declare var GPUShaderStage: {
	readonly VERTEX: number;
	readonly FRAGMENT: number;
	readonly COMPUTE: number;
};

declare var GPUMapMode: {
	readonly READ: number;
	readonly WRITE: number;
};

interface HTMLCanvasElement {
	getContext(
		contextId: "webgpu",
		options?: GPUCanvasConfiguration
	): GPUCanvasContext | null;
}
