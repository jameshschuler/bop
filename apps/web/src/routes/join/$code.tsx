import { createFileRoute } from "@tanstack/react-router";
import { InvitePage } from "#/components/invites/InvitePage";

export const Route = createFileRoute("/join/$code")({
	ssr: false,
	head: () => ({ meta: [{ title: "Join a league · Bop" }] }),
	component: JoinRoute,
});

function JoinRoute() {
	const { code } = Route.useParams();
	return <InvitePage code={code} />;
}
