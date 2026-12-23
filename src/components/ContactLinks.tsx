import { FC, css } from "dreamland/core";

export default function ContactLinks(this: FC) {
	return (
		<span class="contact-links">
			<span class="tooltip-wrapper">
				<a
					href="https://x.com/forcenova_"
					target="_blank"
					rel="me"
					referrer-policy="unsafe-url"
					class="contact-item"
				>
					X
				</a>
				<span class="tooltip">@forcenova_</span>
			</span>
			<span class="sep">/</span>
			<span class="tooltip-wrapper">
				<a href="mailto:me@forcenovas.dev" class="contact-item">
					email
				</a>
				<span class="tooltip">me@forcenovas.dev</span>
			</span>
			<span class="sep">/</span>
			<span class="tooltip-wrapper">
				<a
					href="https://steamcommunity.com/profiles/76561199401549352/images/"
					target="_blank"
					rel="me"
					referrer-policy="unsafe-url"
					class="contact-item"
				>
					steam artworks
				</a>
				<span class="tooltip">spaceone</span>
			</span>
		</span>
	);
}

ContactLinks.style = css`
	:scope {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}

	.contact-item {
		text-decoration: underline !important;
	}

	.contact-item::after {
		display: none !important;
	}

	/* for a finger */
	@media (pointer: coarse) {
		.contact-item {
			display: inline-block;
			padding: 0.5rem 0.15rem;
		}
	}

	.sep {
		color: var(--subtext2);
		margin: 0 0.25rem;
	}
`;
