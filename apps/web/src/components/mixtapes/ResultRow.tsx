import { formatPoints, formatVotes } from "#/lib/format";
import { formatResultDetail } from "#/lib/mixtapes";
import type { MixtapeResult } from "#/types/api";
import { SongRow } from "./SongRow";

interface ResultRowProps {
	result: MixtapeResult;
	isMe: boolean;
}

export function ResultRow({ result, isMe }: ResultRowProps) {
	return (
		<div className="flex flex-col">
			<div className="flex min-w-0 items-baseline gap-3 px-3 pt-3">
				<span className="w-5 shrink-0 text-sm tabular-nums text-muted-foreground">
					{result.rank}
				</span>
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="truncate font-medium">
						{result.displayName}
						{isMe && (
							<span className="font-normal text-muted-foreground"> (you)</span>
						)}
					</span>
					<span className="text-sm tabular-nums text-muted-foreground">
						{formatResultDetail(result)}
					</span>
				</div>
				<span className="whitespace-nowrap font-medium tabular-nums">
					{formatPoints(result.points)}
				</span>
			</div>
			<ul className="flex flex-col pl-8">
				{result.picks.map((pick) => (
					<li key={pick.id}>
						<SongRow song={pick}>
							<span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
								{formatVotes(pick.votes)}
							</span>
						</SongRow>
					</li>
				))}
			</ul>
		</div>
	);
}
