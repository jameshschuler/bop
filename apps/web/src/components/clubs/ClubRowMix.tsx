import { MixStatusText } from "#/components/mixes/MixStatusText";
import { NextStepLabel } from "#/components/mixes/NextStepLabel";
import { nextStep } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";

export function ClubRowMix({ mix }: { mix: MixListItem | null }) {
	if (!mix) {
		return (
			<p className="mt-auto rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
				No mixes yet
			</p>
		);
	}
	const step = nextStep(mix);
	return (
		<div className="mt-auto flex min-w-0 flex-col gap-0.5 rounded-md bg-muted/50 px-3 py-2 text-sm">
			<span className="truncate font-medium">{mix.theme}</span>
			<div className="flex min-w-0 items-center justify-between gap-3">
				<span className="min-w-0 truncate tabular-nums text-muted-foreground">
					<MixStatusText mix={mix} />
				</span>
				{step && <NextStepLabel step={step} />}
			</div>
		</div>
	);
}
