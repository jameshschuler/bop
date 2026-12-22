import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { buttonVariants } from "#/components/ui/button";

export function LandingCta() {
	return (
		<section className="flex flex-col items-start gap-4 rounded-lg bg-muted/50 p-6 sm:flex-row sm:items-center sm:justify-between">
			<div className="flex flex-col gap-1">
				<h2 className="font-display text-2xl font-bold tracking-tight">
					Got a theme in mind?
				</h2>
				<p className="text-muted-foreground">
					Start a club in a minute and drop the link in your group chat.
				</p>
			</div>
			<Link
				to="/login"
				className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
			>
				Start a club
			</Link>
		</section>
	);
}
