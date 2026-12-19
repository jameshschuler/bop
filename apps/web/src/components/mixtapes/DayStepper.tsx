import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { formatDays } from "#/lib/mixtapes";

interface DayStepperProps {
	label: string;
	value: number;
	min: number;
	max: number;
	onChange: (value: number) => void;
	hint: string;
}

export function DayStepper({
	label,
	value,
	min,
	max,
	onChange,
	hint,
}: DayStepperProps) {
	return (
		<fieldset className="flex min-w-0 flex-col gap-2">
			<legend className="text-sm font-medium">{label}</legend>
			<div className="flex items-center gap-3">
				<Button
					type="button"
					variant="outline"
					size="icon-lg"
					aria-label={`Fewer days for ${label.toLowerCase()}`}
					disabled={value <= min}
					onClick={() => onChange(value - 1)}
				>
					<MinusIcon />
				</Button>
				<output
					aria-live="polite"
					className="min-w-16 text-center font-medium tabular-nums"
				>
					{formatDays(value)}
				</output>
				<Button
					type="button"
					variant="outline"
					size="icon-lg"
					aria-label={`More days for ${label.toLowerCase()}`}
					disabled={value >= max}
					onClick={() => onChange(value + 1)}
				>
					<PlusIcon />
				</Button>
			</div>
			<p className="text-sm text-muted-foreground">{hint}</p>
		</fieldset>
	);
}
