import { Input } from "#/components/ui/input";

interface CountInputProps {
	id: string;
	value: string;
	onChange: (value: string) => void;
	min: number;
	max: number;
}

export function CountInput({ id, value, onChange, min, max }: CountInputProps) {
	return (
		<Input
			id={id}
			type="number"
			inputMode="numeric"
			min={min}
			max={max}
			step={1}
			value={value}
			onChange={(event) => onChange(event.target.value)}
			required
			className="tabular-nums"
		/>
	);
}
