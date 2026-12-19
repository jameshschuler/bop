import { Link } from "@tanstack/react-router";
import type { MixSummary } from "#/types/api";
import { MixStatusText } from "./MixStatusText";

export function MixRow({ mix }: { mix: MixSummary }) {
	return (
		<Link
			to="/mixes/$mixId"
			params={{ mixId: mix.id }}
			className="flex min-h-14 min-w-0 flex-col justify-center gap-0.5 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<span className="truncate font-medium">{mix.theme}</span>
			<span className="truncate text-sm tabular-nums text-muted-foreground">
				<MixStatusText mix={mix} />
			</span>
		</Link>
	);
}
