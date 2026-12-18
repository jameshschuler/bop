import { Notice } from "#/components/shared/Notice";
import { EmailCodeFlow } from "./EmailCodeFlow";

interface AddEmailNoticeProps {
	title: string;
	description: string;
}

export function AddEmailNotice({ title, description }: AddEmailNoticeProps) {
	return (
		<Notice title={title} description={description}>
			<div className="w-full sm:max-w-sm">
				<EmailCodeFlow kind="add-email" />
			</div>
		</Notice>
	);
}
