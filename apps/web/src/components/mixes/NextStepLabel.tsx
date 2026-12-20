import { cn } from "cn";
import type { NextStep } from "#/lib/mixes";

export function NextStepLabel({ step }: { step: NextStep }) {
	return (
		<span
			className={cn(
				"inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm",
				step.yourTurn ? "font-medium text-foreground" : "text-muted-foreground",
			)}
		>
			{step.yourTurn && (
				<span aria-hidden className="size-2 rounded-full bg-primary" />
			)}
			{step.label}
		</span>
	);
}
