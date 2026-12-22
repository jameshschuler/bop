interface StatTileProps {
	label: string;
	value: string;
	detail?: string;
}

export function StatTile({ label, value, detail }: StatTileProps) {
	return (
		<div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-muted/50 p-3">
			<dt className="truncate text-sm text-muted-foreground">{label}</dt>
			<dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
			{detail && (
				<dd className="truncate text-xs text-muted-foreground">{detail}</dd>
			)}
		</div>
	);
}
