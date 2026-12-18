import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { LeagueList } from "#/components/leagues/LeagueList";
import { buttonVariants } from "#/components/ui/button";

export function PlayerHome() {
	return (
		<section className="flex flex-col gap-4">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<h1 className="text-xl font-semibold">Your leagues</h1>
				<Link
					to="/leagues/new"
					className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
				>
					Start a league
				</Link>
			</div>
			<LeagueList />
		</section>
	);
}
