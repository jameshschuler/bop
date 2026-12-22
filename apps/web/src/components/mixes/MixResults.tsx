import { CopyButton } from "#/components/shared/CopyButton";
import { Notice } from "#/components/shared/Notice";
import { useAuthUser } from "#/hooks/useAuthUser";
import { trackList } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { ResultRow } from "./ResultRow";

export function MixResults({ mix }: { mix: Mix }) {
	const user = useAuthUser();

	if (mix.results.length === 0) {
		return <Notice title="Nobody picked a song for this one" />;
	}
	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center justify-between gap-3">
				<h2 className="font-medium">Results</h2>
				<CopyButton text={trackList(mix.results)} label="Copy track list" />
			</div>
			<ol className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
				{mix.results.map((result) => (
					<li key={result.userId}>
						<ResultRow result={result} isMe={result.userId === user?.id} />
					</li>
				))}
			</ol>
			<p className="text-sm text-muted-foreground">
				To make a playlist on Spotify, YouTube Music or another app, copy the
				track list and paste it into TuneMyMusic or Soundiiz.
			</p>
		</div>
	);
}
