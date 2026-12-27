import { cn } from "cn";
import { StageBar } from "#/components/shared/StageBar";
import { mixStages, stageIndex } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { MixStatusText } from "./MixStatusText";

export function StageSteps({ mix }: { mix: Mix }) {
	const current = stageIndex(mix.status);

	return (
		<div className="flex max-w-xl flex-col gap-2">
			<div className="flex flex-col gap-1.5">
				<StageBar current={current} />
				<ol className="grid grid-cols-3 gap-2">
					{mixStages.map((stage, i) => (
						<li
							key={stage}
							aria-current={i === current ? "step" : undefined}
							className={cn(
								"text-xs",
								i === current
									? "font-medium text-foreground"
									: "text-muted-foreground",
							)}
						>
							{stage}
						</li>
					))}
				</ol>
			</div>
			<p className="text-sm font-medium tabular-nums">
				<MixStatusText mix={mix} />
			</p>
		</div>
	);
}
