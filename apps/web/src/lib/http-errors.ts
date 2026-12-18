export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
	) {
		super(message);
	}
}

export async function readResponse<T>(response: Response): Promise<T> {
	if (!response.ok) {
		const body = await response.json().catch(() => ({}));
		throw new ApiError(response.status, body.error ?? response.statusText);
	}
	if (response.status === 204) {
		return undefined as T;
	}
	return response.json() as Promise<T>;
}

const maxRetries = 3;

export function shouldRetry(failureCount: number, error: unknown): boolean {
	if (error instanceof ApiError && error.status < 500) {
		return false;
	}
	return failureCount < maxRetries;
}
