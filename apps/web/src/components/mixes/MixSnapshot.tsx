import { cn } from "cn";
import { StageBar } from "#/components/shared/StageBar";
import { stageStyles } from "#/components/shared/stage-styles";
import { Badge } from "#/components/ui/badge";
import { mixStages, stageIndex } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";
import { MixRowProgress } from "./MixRowProgress";
import { MixRowResult } from "./MixRowResult";

export function MixSnapshot({ mix }: { mix: MixListItem }) {
	const current = stageIndex(mix.status);

	return (
		<>
			<div className="flex min-w-0 items-start justify-between gap-3">
				<span className="min-w-0 truncate font-medium">{mix.theme}</span>
				<Badge className={cn("rounded-md", stageStyles[current].badge)}>
					{mixStages[current]}
				</Badge>
			</div>
			{mix.status === "done" ? (
				<MixRowResult mix={mix} />
			) : (
				<>
					<StageBar current={current} />
					<MixRowProgress mix={mix} />
				</>
			)}
		</>
	);
}
