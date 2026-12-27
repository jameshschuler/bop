import { cn } from "cn";

const medals = ["bg-gold", "bg-silver", "bg-bronze"];

export function PodiumRank({ rank }: { rank: number }) {
	const medal = medals[rank - 1];

	return (
		<span
			className={cn(
				"flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
				medal ?? "text-foreground",
				medal && "text-xs text-podium-foreground",
			)}
		>
			{rank}
		</span>
	);
}
