import { MinusIcon, PlusIcon } from "lucide-react";
import { useId } from "react";
import { Button } from "#/components/ui/button";

interface CountStepperProps {
	label: string;
	value: number;
	min: number;
	max: number;
	onChange: (value: number) => void;
	valueText?: string;
	hint?: string;
}

export function CountStepper({
	label,
	value,
	min,
	max,
	onChange,
	valueText = String(value),
	hint,
}: CountStepperProps) {
	const labelId = useId();

	return (
		<fieldset
			aria-labelledby={labelId}
			className="flex min-w-0 items-center justify-between gap-3 p-3"
		>
			<div className="flex min-w-0 flex-col gap-0.5">
				<span id={labelId} className="text-sm font-medium">
					{label}
				</span>
				{hint && <p className="text-sm text-muted-foreground">{hint}</p>}
			</div>
			<div className="flex shrink-0 items-center gap-1">
				<Button
					type="button"
					variant="outline"
					size="icon-lg"
					aria-label={`Decrease ${label.toLowerCase()}, now ${valueText}`}
					disabled={value <= min}
					onClick={() => onChange(value - 1)}
				>
					<MinusIcon />
				</Button>
				<output
					aria-live="polite"
					className="min-w-16 text-center text-sm font-medium whitespace-nowrap tabular-nums"
				>
					{valueText}
				</output>
				<Button
					type="button"
					variant="outline"
					size="icon-lg"
					aria-label={`Increase ${label.toLowerCase()}, now ${valueText}`}
					disabled={value >= max}
					onClick={() => onChange(value + 1)}
				>
					<PlusIcon />
				</Button>
			</div>
		</fieldset>
	);
}
