import { formatPoints } from "#/lib/format";
import type { LeaguePlayer } from "#/types/api";

interface LeaguePlayersProps {
	players: LeaguePlayer[];
	ownerId: string;
	showStandings: boolean;
}

export function LeaguePlayers({
	players,
	ownerId,
	showStandings,
}: LeaguePlayersProps) {
	const List = showStandings ? "ol" : "ul";

	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">
				{showStandings ? "Standings" : "Players"}{" "}
				<span className="tabular-nums text-muted-foreground">
					{players.length}
				</span>
			</h2>
			<List className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{players.map((player) => (
					<li
						key={player.userId}
						className="flex min-w-0 items-center gap-3 p-3"
					>
						{showStandings && (
							<span className="w-5 shrink-0 text-sm tabular-nums text-muted-foreground">
								{player.rank}
							</span>
						)}
						<span className="min-w-0 flex-1 truncate">
							{player.displayName}
						</span>
						{player.userId === ownerId && (
							<span className="whitespace-nowrap text-sm text-muted-foreground">
								Owner
							</span>
						)}
						{showStandings && (
							<span className="whitespace-nowrap font-medium tabular-nums">
								{formatPoints(player.points)}
							</span>
						)}
					</li>
				))}
			</List>
		</div>
	);
}
