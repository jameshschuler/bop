import { Link } from "@tanstack/react-router";
import { formatPlayerCount } from "#/lib/leagues";
import type { LeagueSummary } from "#/types/api";

export function LeagueRow({ league }: { league: LeagueSummary }) {
	return (
		<Link
			to="/leagues/$leagueId"
			params={{ leagueId: league.id }}
			className="flex min-h-14 min-w-0 items-center justify-between gap-3 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<span className="min-w-0 truncate font-medium">{league.name}</span>
			<span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
				{formatPlayerCount(league.playerCount)}
			</span>
		</Link>
	);
}
