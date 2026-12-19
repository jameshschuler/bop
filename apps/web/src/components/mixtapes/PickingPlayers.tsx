import { cn } from "cn";
import { formatPickProgress, formatPlayerPicks } from "#/lib/mixtapes";
import type { Mixtape } from "#/types/api";

export function PickingPlayers({ mixtape }: { mixtape: Mixtape }) {
	return (
		<div className="flex flex-col gap-2">
			<div className="flex min-w-0 items-baseline justify-between gap-3">
				<h2 className="font-medium">Who's picked</h2>
				<span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
					{formatPickProgress(mixtape.players, mixtape.picksPerPlayer)}
				</span>
			</div>
			<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{mixtape.players.map((player) => (
					<li
						key={player.userId}
						className="flex min-w-0 items-center justify-between gap-3 p-3"
					>
						<span className="min-w-0 truncate">{player.displayName}</span>
						<span
							className={cn(
								"whitespace-nowrap text-sm tabular-nums",
								player.picks >= mixtape.picksPerPlayer
									? "font-medium text-foreground"
									: "text-muted-foreground",
							)}
						>
							{formatPlayerPicks(player.picks, mixtape.picksPerPlayer)}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}
