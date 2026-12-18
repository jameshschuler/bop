import { LinkField } from "#/components/shared/LinkField";
import { inviteUrl } from "#/lib/leagues";

export function InviteLink({ code }: { code: string }) {
	return (
		<div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-4">
			<div className="flex flex-col gap-1">
				<h2 className="font-medium">Invite friends</h2>
				<p className="text-sm text-muted-foreground">
					Anyone with this link can join the league.
				</p>
			</div>
			<LinkField
				label="Invite link"
				url={inviteUrl(window.location.origin, code)}
			/>
		</div>
	);
}
