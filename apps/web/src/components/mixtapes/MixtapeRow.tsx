import { Link } from "@tanstack/react-router";
import type { MixtapeSummary } from "#/types/api";
import { MixtapeStatusText } from "./MixtapeStatusText";

export function MixtapeRow({ mixtape }: { mixtape: MixtapeSummary }) {
	return (
		<Link
			to="/mixtapes/$mixtapeId"
			params={{ mixtapeId: mixtape.id }}
			className="flex min-h-14 min-w-0 flex-col justify-center gap-0.5 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<span className="truncate font-medium">{mixtape.theme}</span>
			<span className="truncate text-sm tabular-nums text-muted-foreground">
				<MixtapeStatusText mixtape={mixtape} />
			</span>
		</Link>
	);
}
