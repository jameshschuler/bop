import { cn } from "cn";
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
				<div className="grid grid-cols-3 gap-2">
					{mixStages.map((stage) => (
						<div key={stage} className="flex flex-col gap-1.5">
							<span className="h-1.5 rounded-full bg-primary" />
							<span className="text-xs text-muted-foreground">{stage}</span>
						</div>
					))}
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
							result.rank === 1 && "bg-primary/10",
						)}
					>
						<span className="w-4 shrink-0 font-display font-bold tabular-nums">
							{result.rank}
						</span>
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
							{result.rank === 1 && (
								<span className="rounded-md bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
									Winner
								</span>
							)}
						</div>
					</li>
				))}
			</ol>
		</figure>
	);
}
