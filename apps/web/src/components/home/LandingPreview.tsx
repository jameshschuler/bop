import { cn } from "cn";
import { PodiumRank } from "#/components/shared/PodiumRank";
import { StageBar } from "#/components/shared/StageBar";
import { WinnerTag } from "#/components/shared/WinnerTag";
import { formatPoints } from "#/lib/format";
import { mixStages } from "#/lib/mixes";
import { exampleResults } from "./landing-copy";

export function LandingPreview() {
	return (
		<figure
			aria-label="An example of a mix's results"
			className="flex flex-col gap-4 rounded-lg border border-border bg-background p-4 shadow-sm sm:p-5"
		>
			<div aria-hidden className="flex flex-col gap-3">
				<div className="flex flex-col gap-0.5">
					<span className="text-sm text-muted-foreground">Friday Bangers</span>
					<span className="font-display text-xl font-bold tracking-tight">
						Songs for a long drive
					</span>
				</div>
				<div className="flex flex-col gap-1.5">
					<StageBar current={mixStages.length - 1} />
					<div className="grid grid-cols-3 gap-2">
						{mixStages.map((stage) => (
							<span key={stage} className="text-xs text-muted-foreground">
								{stage}
							</span>
						))}
					</div>
				</div>
			</div>
			<ol
				aria-hidden
				className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border"
			>
				{exampleResults.map((result) => (
					<li
						key={result.rank}
						className={cn(
							"flex min-w-0 items-center gap-3 p-3",
							result.rank === 1 && "bg-gold/15",
						)}
					>
						<PodiumRank rank={result.rank} />
						<span className={cn("size-10 shrink-0 rounded-md", result.tone)} />
						<div className="flex min-w-0 flex-1 flex-col">
							<span className="truncate font-medium">{result.title}</span>
							<span className="truncate text-sm text-muted-foreground">
								{result.artist} · picked by {result.name}
							</span>
						</div>
						<div className="flex shrink-0 flex-col items-end gap-1">
							<span className="whitespace-nowrap font-medium tabular-nums">
								{formatPoints(result.points)}
							</span>
							{result.rank === 1 && <WinnerTag />}
						</div>
					</li>
				))}
			</ol>
		</figure>
	);
}
