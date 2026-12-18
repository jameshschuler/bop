import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { buttonVariants } from "#/components/ui/button";

export function SignedOutHome() {
	return (
		<section className="flex flex-col gap-4 pt-8 sm:pt-16">
			<h1 className="text-2xl font-semibold">
				Themed mixtapes with your friends
			</h1>
			<p className="text-muted-foreground">
				Each round has a theme. Everyone picks a song, everyone votes, and the
				picks become a playlist.
			</p>
			<Link
				to="/login"
				className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
			>
				Log in to play
			</Link>
		</section>
	);
}
