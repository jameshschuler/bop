import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ClubList } from "#/components/clubs/ClubList";
import { buttonVariants } from "#/components/ui/button";

export function PlayerHome() {
	return (
		<section className="flex flex-col gap-4">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<h1 className="text-xl font-semibold sm:text-2xl">Your clubs</h1>
				<Link
					to="/clubs/new"
					className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
				>
					Start a club
				</Link>
			</div>
			<ClubList />
		</section>
	);
}
