import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AddEmailNotice } from "#/components/account/AddEmailNotice";
import { TwoColumn } from "#/components/layout/TwoColumn";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { ApiError } from "#/lib/http-errors";
import { clubQuery } from "#/lib/queries";
import { ClubOwnerMenu } from "./ClubOwnerMenu";
import { ClubRules } from "./ClubRules";
import { ClubTabs } from "./ClubTabs";
import { InviteLink } from "./InviteLink";

export function ClubPage({ clubId }: { clubId: string }) {
	const { data: club, error, refetch } = useQuery(clubQuery(clubId));
	const user = useAuthUser();

	if (error instanceof ApiError && error.status === 404) {
		return (
			<NotFound
				title="Club not found"
				description="The link may be wrong, or you're not in this club."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState
				message="Couldn't load this club."
				onRetry={() => refetch()}
			/>
		);
	}
	if (!club) {
		return (
			<output aria-label="Loading club" className="flex flex-col gap-4">
				<Skeleton className="h-7 w-48" />
				<Skeleton className="h-24 w-full" />
				<Skeleton className="h-32 w-full" />
			</output>
		);
	}
	return (
		<section className="flex flex-col gap-6">
			<div className="flex min-w-0 items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-1">
					<Link
						to="/"
						className="self-start rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						Your clubs
					</Link>
					<h1 className="break-words text-xl font-semibold sm:text-2xl">
						{club.name}
					</h1>
				</div>
				{user?.id === club.ownerId && <ClubOwnerMenu club={club} />}
			</div>
			{user?.is_anonymous && (
				<AddEmailNotice
					title="Add your email"
					description="Get an email when picking opens, when voting opens and when results are in. It also keeps your picks if you switch phones."
				/>
			)}
			<TwoColumn
				main={<ClubTabs club={club} isOwner={user?.id === club.ownerId} />}
				aside={
					<>
						<ClubRules club={club} />
						<InviteLink code={club.inviteCode} />
					</>
				}
			/>
		</section>
	);
}
