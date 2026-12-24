import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import {
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
} from "#/components/ui/dropdown-menu";
import { useThemeContext } from "#/contexts/theme-context";
import type { ThemeChoice } from "#/lib/theme";

const options: { value: ThemeChoice; label: string; Icon: typeof SunIcon }[] = [
	{ value: "system", label: "Match my device", Icon: MonitorIcon },
	{ value: "light", label: "Light", Icon: SunIcon },
	{ value: "dark", label: "Dark", Icon: MoonIcon },
];

export function ThemeMenuGroup() {
	const { choice, choose } = useThemeContext();

	return (
		<DropdownMenuGroup>
			<DropdownMenuLabel>Appearance</DropdownMenuLabel>
			<DropdownMenuRadioGroup
				value={choice}
				onValueChange={(value: ThemeChoice) => choose(value)}
			>
				{options.map(({ value, label, Icon }) => (
					<DropdownMenuRadioItem key={value} value={value} closeOnClick>
						<Icon className="text-muted-foreground" />
						{label}
					</DropdownMenuRadioItem>
				))}
			</DropdownMenuRadioGroup>
		</DropdownMenuGroup>
	);
}
