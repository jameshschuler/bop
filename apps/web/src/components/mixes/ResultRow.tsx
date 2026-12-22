import { cn } from "cn";
import { PlayerAvatar } from "#/components/shared/PlayerAvatar";
import { formatPoints, formatVotes } from "#/lib/format";
import { formatResultDetail } from "#/lib/mixes";
import type { MixResult } from "#/types/api";
import { SongRow } from "./SongRow";

interface ResultRowProps {
	result: MixResult;
	isMe: boolean;
}

export function ResultRow({ result, isMe }: ResultRowProps) {
	const winner = result.rank === 1;

	return (
		<div className={cn("flex flex-col", winner && "bg-primary/10")}>
			<div className="flex min-w-0 items-baseline gap-3 px-3 pt-3">
				<span
					className={cn(
						"w-5 shrink-0 text-sm tabular-nums",
						winner ? "font-semibold text-foreground" : "text-muted-foreground",
					)}
				>
					{result.rank}
				</span>
				<div className="flex min-w-0 flex-1 flex-col">
					<span className="flex min-w-0 items-center gap-2 font-medium">
						<PlayerAvatar
							name={result.displayName}
							avatarUrl={result.avatarUrl}
							size="sm"
						/>
						<span className="truncate">{result.displayName}</span>
						{isMe && (
							<span className="shrink-0 font-normal text-muted-foreground">
								(you)
							</span>
						)}
						{winner && (
							<span className="shrink-0 rounded-md bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
								Winner
							</span>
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
