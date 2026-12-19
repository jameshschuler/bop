import { Link } from "@tanstack/react-router";
import { formatPlayerCount } from "#/lib/clubs";
import type { ClubSummary } from "#/types/api";

export function ClubRow({ club }: { club: ClubSummary }) {
	return (
		<Link
			to="/clubs/$clubId"
			params={{ clubId: club.id }}
			className="flex min-h-14 min-w-0 items-center justify-between gap-3 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<span className="min-w-0 truncate font-medium">{club.name}</span>
			<span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
				{formatPlayerCount(club.playerCount)}
			</span>
		</Link>
	);
}
