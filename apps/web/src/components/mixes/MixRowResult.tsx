import { formatPoints } from "#/lib/format";
import { formatMyResult, formatWinner } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";
import { SongArtwork } from "./SongArtwork";

export function MixRowResult({ mix }: { mix: MixListItem }) {
	const { winner, myResult } = mix;

	if (!winner) {
		return <p className="text-sm text-muted-foreground">No winner this time</p>;
	}
	return (
		<div className="flex min-w-0 items-center gap-3">
			<SongArtwork song={{ ...winner, previewUrl: null }} />
			<div className="flex min-w-0 flex-1 flex-col text-sm">
				<span className="truncate font-medium">{winner.title}</span>
				<span className="truncate text-muted-foreground">
					{winner.artist} · {formatWinner(winner)}
				</span>
			</div>
			{myResult && (
				<div className="flex shrink-0 flex-col items-end text-sm">
					<span className="whitespace-nowrap font-medium tabular-nums">
						{formatPoints(myResult.points)}
					</span>
					<span className="whitespace-nowrap text-muted-foreground">
						{formatMyResult(myResult)}
					</span>
				</div>
			)}
		</div>
	);
}
