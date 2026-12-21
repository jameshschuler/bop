import { useAuthUser } from "#/hooks/useAuthUser";
import { AddEmailNotice } from "./AddEmailNotice";

interface EmailGateProps {
	title: string;
	description: string;
	children: React.ReactNode;
}

export function EmailGate({ title, description, children }: EmailGateProps) {
	const user = useAuthUser();

	if (user === undefined) {
		return null;
	}
	if (user?.is_anonymous) {
		return (
			<div className="max-w-xl">
				<AddEmailNotice title={title} description={description} />
			</div>
		);
	}
	return children;
}
