import { cn } from "cn";

interface TwoColumnProps {
	main: React.ReactNode;
	aside?: React.ReactNode;
}

export function TwoColumn({ main, aside }: TwoColumnProps) {
	return (
		<div
			className={cn(
				"grid grid-cols-1 gap-6",
				aside
					? "lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
					: "max-w-2xl",
			)}
		>
			<div className="flex min-w-0 flex-col gap-6">{main}</div>
			{aside && (
				<aside className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-18">
					{aside}
				</aside>
			)}
		</div>
	);
}
