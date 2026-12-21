import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { buttonVariants } from "#/components/ui/button";
import { LandingPreview } from "./LandingPreview";

export function LandingHero() {
	return (
		<section className="grid grid-cols-1 items-center gap-10 pt-6 sm:pt-12 lg:grid-cols-2 lg:gap-12">
			<div className="flex flex-col gap-5">
				<p className="text-sm font-medium text-primary">
					A song game for friends
				</p>
				<h1 className="text-4xl font-bold sm:text-5xl">
					Pick a song. Vote blind.{" "}
					<span className="text-primary">Crown a winner.</span>
				</h1>
				<p className="text-lg text-muted-foreground">
					Start a club, set a theme like "Songs for a long drive", and everyone
					picks a track. Nobody knows who picked what until the results.
				</p>
				<div className="flex flex-col gap-2 sm:flex-row">
					<Link
						to="/login"
						className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
					>
						Start a club
					</Link>
					<a
						href="#how-it-works"
						className={cn(
							buttonVariants({ variant: "ghost", size: "lg" }),
							"w-full sm:w-auto",
						)}
					>
						How it works
					</a>
				</div>
			</div>
			<LandingPreview />
		</section>
	);
}
