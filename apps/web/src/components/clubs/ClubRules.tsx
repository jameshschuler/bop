import { clubRules } from "#/lib/clubs";
import type { Club } from "#/types/api";

export function ClubRules({ club }: { club: Club }) {
	return (
		<section className="flex flex-col gap-2">
			<h2 className="font-medium">Rules</h2>
			<dl className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{clubRules(club).map((rule) => (
					<div
						key={rule.label}
						className="flex min-w-0 items-center justify-between gap-3 px-3 py-2.5 text-sm"
					>
						<dt className="text-muted-foreground">{rule.label}</dt>
						<dd className="whitespace-nowrap font-medium tabular-nums">
							{rule.value}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
