import { cn } from "cn";
import { PlayerAvatar } from "#/components/shared/PlayerAvatar";
import type { PlayerProgress as Progress } from "#/lib/mixes";

export function PlayerProgress({ progress }: { progress: Progress }) {
	return (
		<div className="flex flex-col gap-2">
			<div className="flex min-w-0 items-baseline justify-between gap-3">
				<h2 className="font-medium">{progress.title}</h2>
				<span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
					{progress.summary}
				</span>
			</div>
			<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{progress.rows.map((row) => (
					<li
						key={row.userId}
						className="flex min-w-0 items-center justify-between gap-3 p-3"
					>
						<span className="flex min-w-0 items-center gap-2">
							<PlayerAvatar
								name={row.displayName}
								avatarUrl={row.avatarUrl}
								size="sm"
							/>
							<span className="truncate">{row.displayName}</span>
						</span>
						<span
							className={cn(
								"whitespace-nowrap text-sm tabular-nums",
								row.done
									? "font-medium text-foreground"
									: "text-muted-foreground",
							)}
						>
							{row.label}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}
