import { landingFeatures } from "./landing-copy";

export function LandingFeatures() {
	return (
		<section className="flex flex-col gap-4">
			<h2 className="font-display text-2xl font-bold tracking-tight">
				Why it's fun
			</h2>
			<ul className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
				{landingFeatures.map((feature) => (
					<li key={feature.title} className="flex gap-3">
						<span
							aria-hidden
							className="mt-2 size-2 shrink-0 rounded-full bg-primary"
						/>
						<div className="flex flex-col gap-1">
							<h3 className="font-medium">{feature.title}</h3>
							<p className="text-sm text-muted-foreground">
								{feature.description}
							</p>
						</div>
					</li>
				))}
			</ul>
		</section>
	);
}
