import { cn } from "cn";
import { mixStages, stageIndex } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { MixStatusText } from "./MixStatusText";

export function StageSteps({ mix }: { mix: Mix }) {
	const current = stageIndex(mix.status);

	return (
		<div className="flex max-w-xl flex-col gap-2">
			<ol className="grid grid-cols-3 gap-2">
				{mixStages.map((stage, i) => (
					<li
						key={stage}
						aria-current={i === current ? "step" : undefined}
						className="flex flex-col gap-1.5"
					>
						<span
							className={cn(
								"h-1.5 rounded-full",
								i <= current ? "bg-primary" : "bg-muted",
							)}
						/>
						<span
							className={cn(
								"text-xs",
								i === current
									? "font-medium text-foreground"
									: "text-muted-foreground",
							)}
						>
							{stage}
						</span>
					</li>
				))}
			</ol>
			<p className="text-sm font-medium tabular-nums">
				<MixStatusText mix={mix} />
			</p>
		</div>
	);
}
