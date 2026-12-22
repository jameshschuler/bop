import { formatMixProgress, nextStep } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";
import { MixStatusText } from "./MixStatusText";
import { NextStepLabel } from "./NextStepLabel";

export function MixRowProgress({ mix }: { mix: MixListItem }) {
	const step = nextStep(mix);
	const progress = formatMixProgress(mix);

	return (
		<div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
			<div className="flex min-w-0 flex-col gap-0.5 text-sm">
				<span className="truncate tabular-nums">
					<MixStatusText mix={mix} />
				</span>
				{progress && (
					<span className="truncate tabular-nums text-muted-foreground">
						{progress}
					</span>
				)}
			</div>
			{step && <NextStepLabel step={step} />}
		</div>
	);
}
