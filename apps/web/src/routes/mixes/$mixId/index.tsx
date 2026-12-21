import { createFileRoute } from "@tanstack/react-router";
import { MixPage } from "#/components/mixes/MixPage";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/mixes/$mixId/")({
	ssr: false,
	beforeLoad: requireSession,
	component: MixRoute,
});

function MixRoute() {
	const { mixId } = Route.useParams();
	return (
		<PlayerGate>
			<MixPage mixId={mixId} />
		</PlayerGate>
	);
}
