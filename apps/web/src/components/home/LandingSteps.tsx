import { cn } from "cn";
import { landingSteps } from "./landing-copy";

export function LandingSteps() {
	return (
		<section id="how-it-works" className="flex scroll-mt-20 flex-col gap-4">
			<h2 className="font-display text-2xl font-bold tracking-tight">
				How it works
			</h2>
			<ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				{landingSteps.map((step, i) => (
					<li
						key={step.title}
						className="flex gap-3 rounded-lg bg-muted/50 p-4 sm:flex-col sm:gap-2"
					>
						<span
							className={cn(
								"flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
								step.badge,
							)}
						>
							{i + 1}
						</span>
						<div className="flex flex-col gap-1">
							<h3 className="font-medium">{step.title}</h3>
							<p className="text-sm text-muted-foreground">
								{step.description}
							</p>
						</div>
					</li>
				))}
			</ol>
		</section>
	);
}
