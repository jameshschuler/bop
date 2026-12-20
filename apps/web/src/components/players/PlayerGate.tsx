import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { Notice } from "#/components/shared/Notice";
import { Skeleton } from "#/components/ui/skeleton";
import { meQuery } from "#/lib/queries";
import { NameForm } from "./NameForm";

export function PlayerGate({ children }: { children: React.ReactNode }) {
	const me = useQuery(meQuery);

	if (me.isPending) {
		return <Skeleton className="h-24 w-full" />;
	}
	if (me.isError) {
		return (
			<ErrorState
				message="Couldn't load your profile."
				onRetry={() => me.refetch()}
			/>
		);
	}
	if (me.data.displayName === null) {
		return (
			<div className="max-w-xl">
				<Notice
					title="Pick a name"
					description="This is what your club sees next to your picks and on the leaderboard."
				>
					<NameForm name={null} />
				</Notice>
			</div>
		);
	}
	return children;
}
