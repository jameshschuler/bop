import { Badge } from "#/components/ui/badge";
import { isOpen, mixStages, stageIndex } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";
import { MixRowProgress } from "./MixRowProgress";
import { MixRowResult } from "./MixRowResult";
import { StageBar } from "./StageBar";

export function MixSnapshot({ mix }: { mix: MixListItem }) {
	const current = stageIndex(mix.status);

	return (
		<>
			<div className="flex min-w-0 items-start justify-between gap-3">
				<span className="min-w-0 truncate font-medium">{mix.theme}</span>
				<Badge
					variant={isOpen(mix) ? "default" : "secondary"}
					className="rounded-md"
				>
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
