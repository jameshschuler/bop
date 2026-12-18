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
		return <AddEmailNotice title={title} description={description} />;
	}
	return children;
}
