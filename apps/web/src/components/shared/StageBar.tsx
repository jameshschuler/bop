import { cn } from "cn";
import { stageStyles } from "#/components/shared/stage-styles";
import { mixStages } from "#/lib/mixes";

export function StageBar({ current }: { current: number }) {
	return (
		<div aria-hidden className="grid grid-cols-3 gap-2">
			{mixStages.map((stage, i) => (
				<span
					key={stage}
					className={cn(
						"h-1.5 rounded-full",
						i <= current ? stageStyles[i].bar : "bg-muted",
					)}
				/>
			))}
		</div>
	);
}
