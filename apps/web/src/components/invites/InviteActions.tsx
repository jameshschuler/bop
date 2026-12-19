import { AddEmailNotice } from "#/components/account/AddEmailNotice";
import { PlayerGate } from "#/components/players/PlayerGate";
import { useAuthUser } from "#/hooks/useAuthUser";
import type { Invite } from "#/types/api";
import { JoinClubButton } from "./JoinClubButton";
import { SignedOutInviteActions } from "./SignedOutInviteActions";

interface InviteActionsProps {
	invite: Invite;
	code: string;
}

export function InviteActions({ invite, code }: InviteActionsProps) {
	const user = useAuthUser();

	if (user === undefined) {
		return null;
	}
	if (!user) {
		return (
			<SignedOutInviteActions code={code} allowGuests={invite.allowGuests} />
		);
	}
	if (user.is_anonymous && !invite.allowGuests) {
		return (
			<AddEmailNotice
				title="This club needs an email"
				description="Add your email to join. You'll get an email when picking opens, when voting opens and when results are in."
			/>
		);
	}
	return (
		<PlayerGate>
			<JoinClubButton clubId={invite.id} code={code} />
		</PlayerGate>
	);
}
