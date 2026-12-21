import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { buttonVariants } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { useUpdateClub } from "#/hooks/useUpdateClub";
import { clubFormFrom } from "#/lib/clubs";
import { ApiError } from "#/lib/http-errors";
import { clubQuery } from "#/lib/queries";
import { ClubSettingsForm } from "./ClubSettingsForm";

export function EditClubForm({ clubId }: { clubId: string }) {
	const { data: club, error, refetch } = useQuery(clubQuery(clubId));
	const updateClub = useUpdateClub(clubId);
	const user = useAuthUser();
	const navigate = useNavigate();

	if (
		(error instanceof ApiError && error.status === 404) ||
		(club && user && club.ownerId !== user.id)
	) {
		return (
			<NotFound
				title="You can't edit this club"
				description="Only the club owner can change its name and rules."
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
			<output
				aria-label="Loading club"
				className="flex max-w-xl flex-col gap-4"
			>
				<Skeleton className="h-7 w-40" />
				<Skeleton className="h-9 w-full" />
				<Skeleton className="h-40 w-full" />
			</output>
		);
	}
	return (
		<section className="flex max-w-xl flex-col gap-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-xl font-semibold">Edit club</h1>
				<p className="text-sm text-muted-foreground">
					New rules apply to mixes you start from now on.
				</p>
			</div>
			<ClubSettingsForm
				initial={clubFormFrom(club)}
				submitLabel="Save changes"
				pendingLabel="Saving…"
				failure="Couldn't save the club"
				mutation={updateClub}
				onSubmit={(settings) =>
					updateClub.mutate(settings, {
						onSuccess: () =>
							navigate({ to: "/clubs/$clubId", params: { clubId } }),
					})
				}
			>
				<Link
					to="/clubs/$clubId"
					params={{ clubId }}
					className={cn(
						buttonVariants({ variant: "ghost", size: "lg" }),
						"w-full sm:w-auto",
					)}
				>
					Cancel
				</Link>
			</ClubSettingsForm>
		</section>
	);
}
