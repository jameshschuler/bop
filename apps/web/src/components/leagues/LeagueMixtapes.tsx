import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { MixtapeRow } from "#/components/mixtapes/MixtapeRow";
import { Notice } from "#/components/shared/Notice";
import { buttonVariants } from "#/components/ui/button";
import { isOpen } from "#/lib/mixtapes";
import type { League } from "#/types/api";

interface LeagueMixtapesProps {
	league: League;
	isOwner: boolean;
}

export function LeagueMixtapes({ league, isOwner }: LeagueMixtapesProps) {
	const canStart = isOwner && !league.mixtapes.some(isOpen);

	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">Mixtapes</h2>
			{league.mixtapes.length === 0 ? (
				<Notice
					title="No mixtapes yet"
					description={
						isOwner
							? "Start one with a theme, and everyone picks songs for it."
							: "When the owner starts one, you'll pick songs for its theme here."
					}
				/>
			) : (
				<ul className="flex flex-col gap-2">
					{league.mixtapes.map((mixtape) => (
						<li key={mixtape.id}>
							<MixtapeRow mixtape={mixtape} />
						</li>
					))}
				</ul>
			)}
			{canStart && (
				<Link
					to="/leagues/$leagueId/mixtapes/new"
					params={{ leagueId: league.id }}
					className={cn(
						buttonVariants({ size: "lg" }),
						"w-full sm:w-auto sm:self-start",
					)}
				>
					Start a mixtape
				</Link>
			)}
		</div>
	);
}
