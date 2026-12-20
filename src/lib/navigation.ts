import { cn } from "@/lib/utils";

export function isActivePath(pathname: string, href: string) {
	if (href === "/") {
		return pathname === "/";
	}

	return pathname === href || pathname.startsWith(`${href}/`);
}

export function navItemClassName(isActive: boolean, mobile = false) {
	return cn(
		mobile
			? "rounded-xl px-3 py-2.5 text-base hover:bg-(--sand)/25"
			: "rounded-full px-3 py-2 transition-colors hover:bg-(--sand)/25 hover:text-(--espresso)",
		isActive &&
			(mobile ? "bg-(--sand)/35 font-semibold text-(--espresso)" : "bg-(--sand)/35 font-semibold text-(--espresso)"),
	);
}
