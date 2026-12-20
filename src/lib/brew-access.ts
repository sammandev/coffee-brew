import type { BrewStatus, Role } from "@/lib/types";

export function canReadUnpublishedBrew(role: Role | null | undefined) {
	return role === "admin" || role === "superuser";
}

/** Row level security decides what a signed-in viewer may read, so only anonymous viewers take the published-only path. */
export function shouldReadUnpublishedBrew(session: { userId: string; role: Role } | null | undefined) {
	return Boolean(session);
}

export function canAccessBrew(
	status: BrewStatus | string,
	role: Role | null | undefined,
	options?: { isOwner?: boolean },
) {
	if (status === "published" || options?.isOwner) {
		return true;
	}

	return canReadUnpublishedBrew(role);
}
