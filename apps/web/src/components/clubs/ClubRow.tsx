import { Link } from "@tanstack/react-router";
import { useAuthUser } from "#/hooks/useAuthUser";
import { clubStanding, formatClubCounts } from "#/lib/clubs";
import type { ClubSummary } from "#/types/api";
import { ClubRowMix } from "./ClubRowMix";

export function ClubRow({ club }: { club: ClubSummary }) {
	const user = useAuthUser();
	const standing = clubStanding(club);

	return (
		<Link
			to="/clubs/$clubId"
			params={{ clubId: club.id }}
			className="flex h-full min-w-0 flex-col gap-3 rounded-lg border border-border p-4 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<div className="flex min-w-0 items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-0.5">
					<span className="truncate font-display text-lg font-bold tracking-tight">
						{club.name}
					</span>
					<span className="truncate text-sm tabular-nums text-muted-foreground">
						{user?.id === club.ownerId && "Owner · "}
						{formatClubCounts(club)}
					</span>
				</div>
				{standing && (
					<div className="flex shrink-0 flex-col items-end">
						<span className="font-display text-lg font-bold tabular-nums">
							{standing.rank}
						</span>
						<span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
							{standing.points}
						</span>
					</div>
				)}
			</div>
			<ClubRowMix mix={club.latestMix} />
		</Link>
	);
}
