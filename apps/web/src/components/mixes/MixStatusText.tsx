import { useNow } from "#/hooks/useNow";
import { formatMixStatus, tickInterval } from "#/lib/mixes";
import type { MixSummary } from "#/types/api";

export function MixStatusText({ mix }: { mix: MixSummary }) {
	const now = useNow(tickInterval([mix], new Date()));
	return <>{formatMixStatus(mix, now)}</>;
}
