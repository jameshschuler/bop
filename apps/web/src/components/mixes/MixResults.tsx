import { Notice } from "#/components/shared/Notice";
import { useAuthUser } from "#/hooks/useAuthUser";
import type { Mix } from "#/types/api";
import { ResultRow } from "./ResultRow";

export function MixResults({ mix }: { mix: Mix }) {
	const user = useAuthUser();

	if (mix.results.length === 0) {
		return <Notice title="Nobody picked a song for this one" />;
	}
	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">Results</h2>
			<ol className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
				{mix.results.map((result) => (
					<li key={result.userId}>
						<ResultRow result={result} isMe={result.userId === user?.id} />
					</li>
				))}
			</ol>
		</div>
	);
}
