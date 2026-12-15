import { FC, css } from "dreamland/core";
import { swivelIn, swivelOut } from "metro-dreamland";

export function WebButton(
	this: FC<
		{
			src: string;
			href?: string;
			alt?: string;
			title?: string;
			"on:click"?: (e: MouseEvent) => void;
		},
		{ image: HTMLImageElement }
	>
) {
	this.cx.mount = () => {
		this.image.addEventListener("error", () => {
			console.error("Oh no :(");
			this.root.style.visibility = "hidden";
			this.root.style.width = "0";
			this.root.style.minWidth = "0";
		});
	};

	if (this.title) {
		this.alt = this.alt || "A web button with the description: " + this.title;
	}

	return (
		<a
			class="web-button"
			href={this.href || ""}
			target={this.href ? "_blank" : "_self"}
			referrer-policy="unsafe-url"
			on:click={(e: MouseEvent) => {
				this["on:click"]?.(e);
			}}
		>
			<img
				loading="lazy"
				src={this.src}
				alt={this.alt || this.href}
				title={this.title || this.alt || ""}
				this={use(this.image)}
			/>
		</a>
	);
}

WebButton.style = css`
	:scope {
		min-width: max(88px, calc(6.5rem));
		height: max(31px, 2.3rem);
		border: none !important;
		display: inline-block;
		font-size: 0;
	}
	img {
		image-rendering: pixelated;
		image-rendering: crisp-edges;
		width: auto;
		height: 100%;
	}
	:scope:after {
		display: none;
	}
`;

function PeopleButtons(this: FC) {
	return (
		<>
			<WebButton
				src="https://tiago.zip/button.gif"
				href="https://tiago.zip"
			/>
			<WebButton
				src="/buttons/jack.cab.gif"
				href="https://jack.cab/?utm_content=jack-button"
			/>
			<WebButton
				src="./buttons/bomberfish.png"
				title="Hes making really nice projects at github!"
				href="https://bomberfish.ca"
			/>
			<WebButton
				src="https://melankorin.net/assets/img/buttons/button-1.gif"
				href="https://melankorin.net"
			/>
			<WebButton src="https://wearr.dev/88x31.gif" href="https://wearr.dev" />
			<WebButton
				src="https://qwq.sh/88x31/hazelcaffe.png"
				href="https://qwq.sh"
			/>
			<WebButton
				src="https://lunarion31.dev/static/img/buttons/lumi.gif"
				href="https://lunarion31.dev"
			/>
			<WebButton
				src="https://notfire.cc/design/images/buttons/notfire-cc-88x31-af.gif"
				href="https://notfire.cc"
			/>
			<WebButton src="/buttons/ipg.gif" href="https://invoxiplaygames.uk" />
		</>
	);
}

function OtherButtons(this: FC) {
	return (
		<>
			<WebButton
				src="/buttons/dreamland.gif"
				title="Made with dreamland.js, a small, utilitarian web framework"
				href="https://dreamland.js.org/?uwu"
			/>
			<WebButton
				src="/buttons/telegram.png"
				title="One of the best messengers!"
				href="https://telegram.org"
			/>
			<WebButton
				src="/buttons/any-browser.gif"
				title="View this site on *any* web browser! No, seriously!"
				href="https://anybrowser.org/campaign/index.html"
			/>
			<WebButton
				src="/buttons/tetrio.png"
				title="Puzzle in this modern yet familiar online stacker!"
				href="https://tetr.io"
			/>
			<WebButton
				src="/buttons/github.png"
				title="With love from coders for coders!"
				href="https://github.com"
			/>	
			<WebButton
				src="https://eightyeightthirty.one/88x31.png"
				href="https://eightyeightthirty.one/#forcenovas.dev"
			/>
			<WebButton
				src="https://smokepowered.com/smoke.gif"
				href="https://smokepowered.com"
			/>
			<WebButton
				src="./buttons/arch.png"
				title="I use arch btw!"
				href="https://archlinux.org"
			/>
			<iframe src="//incr.easrng.net/badge?key=changeme" 
			style="background: url(//incr.easrng.net/bg.gif)" 
			title="increment badge" 
			width="88" height="31" frameborder="50"></iframe>
			<WebButton
				src="/buttons/mariokart.gif"
				title="Play some Mario Kart!"
				href="https://bomberfish.github.io/N64Wasm"
			/>
			<WebButton
				src="/buttons/necoarc-88x31.gif"
				title="the profaned one"
				href="https://necoarc.dev"
			/>
			<WebButton
				src="/buttons/talker.gif"
				title="This website really does talk!"
				on:click={() => {
					if ("speechSynthesis" in window) {
						window.speechSynthesis.cancel();
						const text = prompt("Enter text to speak:");
						if (text) {
							const utterance = new SpeechSynthesisUtterance(text);
							window.speechSynthesis.speak(utterance);
						}
					} else {
						alert("your browser sucks!");
					}
				}}
			/>
		</>
	);
}

export function ButtonList(this: FC) {
	// the marquees (and the buttons' bobbing) hold still until the list
	// first scrolls into view, so they start from the beginning on screen
	this.cx.mount = () => {
		if (!("IntersectionObserver" in window)) {
			this.root.classList.remove("webbtns-wait");
			return;
		}
		const observer = new IntersectionObserver((entries) => {
			if (!entries.some((e) => e.isIntersecting)) return;
			this.root.classList.remove("webbtns-wait");
			observer.disconnect();
		});
		observer.observe(this.root);
		return () => observer.disconnect();
	};

	return (
		<span class="webbtns-wait">
			<span class="webbtns">
				<PeopleButtons />
				<PeopleButtons />
			</span>
			<span class="webbtns fast">
				<OtherButtons />
				<OtherButtons />
			</span>
		</span>
	);
}

ButtonList.style = css`
	.webbtns {
		display: inline-flex;
		flex-direction: row;
		white-space: nowrap;
		gap: 0.75rem;
		padding-right: 0.75rem;
		flex-wrap: nowrap;

		margin-block: 0.5rem;

		animation: move 25s linear infinite;
		animation-fill-mode: both;
	}

	.webbtns.fast {
		animation-duration: 16.5s;
	}

	.webbtns:hover,
	.webbtns:hover > a {
		animation-play-state: paused;
	}

	@keyframes move {
		0% {
			transform: translateX(0%);
		}

		100% {
			transform: translateX(-50%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.webbtns {
			flex-wrap: wrap;
		}
	}
`;

// A phone toast: a strip in the accent colour that swings down from the
// top edge of the screen and back up again (swivel, metro-dreamland).
export function CopiedToast(this: FC) {
	this.cx.mount = () => {
		const el = this.root as HTMLElement;
		void swivelIn(el);
		setTimeout(() => {
			void swivelOut(el).then(() => el.remove());
		}, 2000);
	};

	return (
		<div class="toast on-color c-accent" role="status">
			<span class="material-symbols">content_copy</span>
			Copied to clipboard!
		</div>
	);
}

CopiedToast.style = css`
	/* body is the containing block for fixed elements (see style.css), so
	   this is the top of the page; the one place a toast is shown is the
	   home page, which is exactly one screen tall */
	:scope {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 3.25rem;
		padding: 0.6rem 1.25rem;
		padding-top: max(0.6rem, env(safe-area-inset-top));
		background: var(--tile-bg);
		font-size: 1.05rem;
		font-weight: 600;
	}
`;

export function showCopiedToast() {
	document.body.appendChild(<CopiedToast />);
}
