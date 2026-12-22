import { CountStepper } from "#/components/shared/CountStepper";
import { SettingsGroup } from "#/components/shared/SettingsGroup";
import {
	formatDateTime,
	formatDays,
	type MixForm,
	maxPickingDays,
	maxVotingDays,
	minDays,
} from "#/lib/mixes";

interface MixDaysFieldsProps {
	form: MixForm;
	onChange: (form: MixForm) => void;
	closeTimes: { picksCloseAt: Date; votesCloseAt: Date };
	pickingClosed?: boolean;
}

export function MixDaysFields({
	form,
	onChange,
	closeTimes,
	pickingClosed = false,
}: MixDaysFieldsProps) {
	return (
		<SettingsGroup title="How long it runs">
			{!pickingClosed && (
				<CountStepper
					label="Picking"
					value={form.pickingDays}
					valueText={formatDays(form.pickingDays)}
					min={minDays}
					max={maxPickingDays}
					onChange={(pickingDays) => onChange({ ...form, pickingDays })}
					hint={`Closes ${formatDateTime(closeTimes.picksCloseAt.toISOString())}`}
				/>
			)}
			<CountStepper
				label={pickingClosed ? "Voting from today" : "Voting"}
				value={form.votingDays}
				valueText={formatDays(form.votingDays)}
				min={minDays}
				max={maxVotingDays}
				onChange={(votingDays) => onChange({ ...form, votingDays })}
				hint={`Closes ${formatDateTime(closeTimes.votesCloseAt.toISOString())}`}
			/>
		</SettingsGroup>
	);
}
