import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { maxThemeLength } from "#/lib/mixes";

interface MixThemeFieldProps {
	value: string;
	onChange: (theme: string) => void;
}

export function MixThemeField({ value, onChange }: MixThemeFieldProps) {
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor="mix-theme">Theme</Label>
			<Input
				id="mix-theme"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				placeholder="Songs for a long drive"
				maxLength={maxThemeLength}
				autoComplete="off"
				required
			/>
		</div>
	);
}
