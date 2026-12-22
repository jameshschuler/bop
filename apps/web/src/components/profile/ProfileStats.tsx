import { useQuery } from "@tanstack/react-query";
import { SongRow } from "#/components/mixes/SongRow";
import { ErrorState } from "#/components/shared/ErrorState";
import { Notice } from "#/components/shared/Notice";
import { Skeleton } from "#/components/ui/skeleton";
import { formatVotes } from "#/lib/format";
import { statTiles } from "#/lib/players";
import { statsQuery } from "#/lib/queries";
import { StatTile } from "./StatTile";

const placeholders = Array.from({ length: 6 }, (_, i) => i);

export function ProfileStats() {
	const { data: stats, error, refetch } = useQuery(statsQuery);

	if (error) {
		return (
			<ErrorState
				message="Couldn't load your stats."
				onRetry={() => refetch()}
			/>
		);
	}
	if (!stats) {
		return (
			<output
				aria-label="Loading stats"
				className="grid grid-cols-2 gap-2 sm:grid-cols-3"
			>
				{placeholders.map((i) => (
					<Skeleton key={i} className="h-20" />
				))}
			</output>
		);
	}
	if (stats.mixesPlayed === 0) {
		return (
			<Notice
				title="No stats yet"
				description="Your points, wins and best pick show up here after your first mix is scored."
			/>
		);
	}
	return (
		<div className="flex flex-col gap-4">
			<dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{statTiles(stats).map((tile) => (
					<StatTile key={tile.label} {...tile} />
				))}
			</dl>
			{stats.bestPick && (
				<div className="flex flex-col gap-2">
					<h3 className="text-sm font-medium">Best pick</h3>
					<div className="rounded-lg border border-border">
						<SongRow song={stats.bestPick}>
							<div className="flex shrink-0 flex-col items-end text-sm">
								<span className="whitespace-nowrap font-medium tabular-nums">
									{formatVotes(stats.bestPick.votes)}
								</span>
								<span className="max-w-32 truncate text-muted-foreground">
									{stats.bestPick.theme}
								</span>
							</div>
						</SongRow>
					</div>
				</div>
			)}
		</div>
	);
}
