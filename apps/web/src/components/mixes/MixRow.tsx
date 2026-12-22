import { Link } from "@tanstack/react-router";
import type { MixListItem } from "#/types/api";
import { MixSnapshot } from "./MixSnapshot";

export function MixRow({ mix }: { mix: MixListItem }) {
	return (
		<Link
			to="/mixes/$mixId"
			params={{ mixId: mix.id }}
			className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-4"
		>
			<MixSnapshot mix={mix} />
		</Link>
	);
}
