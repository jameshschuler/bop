import { createFileRoute } from "@tanstack/react-router";
import { PlayerGate } from "#/components/players/PlayerGate";
import { ProfilePage } from "#/components/profile/ProfilePage";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/profile")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Profile · Bop" }] }),
	component: ProfileRoute,
});

function ProfileRoute() {
	return (
		<PlayerGate>
			<ProfilePage />
		</PlayerGate>
	);
}
