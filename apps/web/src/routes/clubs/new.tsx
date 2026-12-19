import { createFileRoute } from "@tanstack/react-router";
import { EmailGate } from "#/components/account/EmailGate";
import { NewClubForm } from "#/components/clubs/NewClubForm";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/clubs/new")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Start a club · Bop" }] }),
	component: NewClubRoute,
});

function NewClubRoute() {
	return (
		<PlayerGate>
			<EmailGate
				title="Add your email to start a club"
				description="Your club's emails come from your account, and it keeps the club safe if you switch phones."
			>
				<NewClubForm />
			</EmailGate>
		</PlayerGate>
	);
}
