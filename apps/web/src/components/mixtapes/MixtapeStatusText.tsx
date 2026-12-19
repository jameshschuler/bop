import { useNow } from "#/hooks/useNow";
import { formatMixtapeStatus, tickInterval } from "#/lib/mixtapes";
import type { MixtapeSummary } from "#/types/api";

export function MixtapeStatusText({ mixtape }: { mixtape: MixtapeSummary }) {
	const now = useNow(tickInterval([mixtape], new Date()));
	return <>{formatMixtapeStatus(mixtape, now)}</>;
}
