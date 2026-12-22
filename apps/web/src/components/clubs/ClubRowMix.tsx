import { MixSnapshot } from "#/components/mixes/MixSnapshot";
import type { MixListItem } from "#/types/api";

export function ClubRowMix({ mix }: { mix: MixListItem | null }) {
	if (!mix) {
		return (
			<p className="mt-auto rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
				No mixes yet
			</p>
		);
	}
	return (
		<div className="mt-auto flex min-w-0 flex-col gap-3 rounded-md bg-muted/50 p-3">
			<MixSnapshot mix={mix} />
		</div>
	);
}
