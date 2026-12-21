import { Link } from "@tanstack/react-router";
import { nextStep } from "#/lib/mixes";
import type { MixListItem } from "#/types/api";
import { MixStatusText } from "./MixStatusText";
import { NextStepLabel } from "./NextStepLabel";

export function MixRow({ mix }: { mix: MixListItem }) {
	const step = nextStep(mix);

	return (
		<Link
			to="/mixes/$mixId"
			params={{ mixId: mix.id }}
			className="flex min-h-14 min-w-0 items-center gap-3 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<span className="truncate font-medium">{mix.theme}</span>
				<span className="truncate text-sm tabular-nums text-muted-foreground">
					<MixStatusText mix={mix} />
				</span>
			</div>
			{step && <NextStepLabel step={step} />}
		</Link>
	);
}
