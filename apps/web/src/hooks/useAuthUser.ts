import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "#/lib/supabase";

// undefined until the browser has read the session, so the server and first render agree.
export function useAuthUser(): User | null | undefined {
	const [user, setUser] = useState<User | null>();

	useEffect(() => {
		const { data } = supabase.auth.onAuthStateChange((_event, session) => {
			setUser(session?.user ?? null);
		});
		return () => data.subscription.unsubscribe();
	}, []);

	return user;
}
