import { CountStepper } from "#/components/shared/CountStepper";
import { SettingsGroup } from "#/components/shared/SettingsGroup";
import { maxPoints, podiumInOrder } from "#/lib/clubs";

const podiumPlaces = ["1st place", "2nd place", "3rd place"];

interface PodiumPointsFieldProps {
	value: number[];
	onChange: (value: number[]) => void;
}

export function PodiumPointsField({ value, onChange }: PodiumPointsFieldProps) {
	function setPlace(place: number, points: number) {
		onChange(value.map((current, i) => (i === place ? points : current)));
	}

	return (
		<SettingsGroup
			title="Podium points"
			description="Extra points for the top three songs. Ties share a place."
			error={
				podiumInOrder(value)
					? undefined
					: "Each place needs the same or fewer points than the one above it."
			}
		>
			{podiumPlaces.map((place, i) => (
				<CountStepper
					key={place}
					label={place}
					value={value[i]}
					min={0}
					max={maxPoints}
					onChange={(points) => setPlace(i, points)}
				/>
			))}
		</SettingsGroup>
	);
}
