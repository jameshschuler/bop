import type { LeaguePlayer } from "#/types/api";

interface LeaguePlayersProps {
	players: LeaguePlayer[];
	ownerId: string;
}

export function LeaguePlayers({ players, ownerId }: LeaguePlayersProps) {
	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">
				Players{" "}
				<span className="tabular-nums text-muted-foreground">
					{players.length}
				</span>
			</h2>
			<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{players.map((player) => (
					<li
						key={player.userId}
						className="flex min-w-0 items-center justify-between gap-3 p-3"
					>
						<span className="min-w-0 truncate">{player.displayName}</span>
						{player.userId === ownerId && (
							<span className="whitespace-nowrap text-sm text-muted-foreground">
								Owner
							</span>
						)}
					</li>
				))}
			</ul>
		</div>
	);
}
