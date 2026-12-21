import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { formatPlayerCount } from "#/lib/clubs";
import { ApiError } from "#/lib/http-errors";
import { inviteQuery } from "#/lib/queries";
import { InviteActions } from "./InviteActions";

export function InvitePage({ code }: { code: string }) {
	const { data: invite, error, refetch } = useQuery(inviteQuery(code));

	if (error instanceof ApiError && error.status === 404) {
		return (
			<NotFound
				title="Invite not found"
				description="Check the link, or ask whoever sent it for a new one."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState
				message="Couldn't load this invite."
				onRetry={() => refetch()}
			/>
		);
	}
	if (!invite) {
		return (
			<output aria-label="Loading invite" className="flex flex-col gap-3">
				<Skeleton className="h-5 w-32" />
				<Skeleton className="h-7 w-48" />
				<Skeleton className="h-9 w-full sm:w-32" />
			</output>
		);
	}
	return (
		<section className="flex max-w-xl flex-col gap-4">
			<div className="flex min-w-0 flex-col gap-1">
				<p className="break-words text-sm text-muted-foreground">
					{invite.ownerName} invited you to
				</p>
				<h1 className="break-words text-xl font-semibold">{invite.name}</h1>
				<p className="text-sm tabular-nums text-muted-foreground">
					{formatPlayerCount(invite.playerCount)}
				</p>
			</div>
			<InviteActions invite={invite} code={code} />
		</section>
	);
}
