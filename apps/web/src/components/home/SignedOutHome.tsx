import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { buttonVariants } from "#/components/ui/button";

const steps = [
	{
		title: "Pick",
		description:
			"Each mix has a theme. Everyone picks a song for it from Apple Music.",
	},
	{
		title: "Vote",
		description:
			"Vote for your favorites from everyone's picks. Nobody sees who picked what.",
	},
	{
		title: "Win",
		description:
			"Votes turn into points. Then see who picked what, and where you stand in your club.",
	},
];

export function SignedOutHome() {
	return (
		<section className="flex flex-col gap-10 pt-8 sm:pt-16">
			<div className="flex max-w-xl flex-col gap-4">
				<h1 className="text-2xl font-semibold sm:text-3xl">
					Themed mixes with your friends
				</h1>
				<p className="text-muted-foreground">
					Start a club, set a theme, and find out whose taste wins.
				</p>
				<Link
					to="/login"
					className={cn(
						buttonVariants({ size: "lg" }),
						"w-full sm:w-auto sm:self-start",
					)}
				>
					Log in to play
				</Link>
			</div>
			<ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				{steps.map((step, i) => (
					<li
						key={step.title}
						className="flex flex-col gap-1 rounded-lg bg-muted/50 p-4"
					>
						<span className="text-sm tabular-nums text-muted-foreground">
							{i + 1}
						</span>
						<h2 className="font-medium">{step.title}</h2>
						<p className="text-sm text-muted-foreground">{step.description}</p>
					</li>
				))}
			</ol>
		</section>
	);
}
