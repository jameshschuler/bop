import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { ApiError } from "#/lib/http-errors";
import { isOpen } from "#/lib/mixes";
import { mixQuery } from "#/lib/queries";
import { EditMixForm } from "./EditMixForm";

export function EditMixPage({ mixId }: { mixId: string }) {
	const { data: mix, error, refetch } = useQuery(mixQuery(mixId));
	const user = useAuthUser();

	if (
		(error instanceof ApiError && error.status === 404) ||
		(mix && user && mix.ownerId !== user.id)
	) {
		return (
			<NotFound
				title="You can't edit this mix"
				description="Only the club owner can change a mix."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState message="Couldn't load this mix." onRetry={() => refetch()} />
		);
	}
	if (!mix) {
		return (
			<output aria-label="Loading mix" className="flex max-w-xl flex-col gap-4">
				<Skeleton className="h-7 w-40" />
				<Skeleton className="h-9 w-full" />
				<Skeleton className="h-24 w-full" />
			</output>
		);
	}
	if (!isOpen(mix)) {
		return (
			<NotFound
				title="This mix can't change now"
				description="Voting has closed, so its theme and times are set."
			/>
		);
	}
	return <EditMixForm mix={mix} />;
}
