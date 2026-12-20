"use client";

import { BookOpen, Coffee, Home, MessagesSquare, NotebookPen, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";
import { isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface MobileTabBarProps {
	accountHref: string;
	isAuthenticated: boolean;
}

/** Thumb-reach navigation for phones and tablets; the header links take over from lg up. */
export function MobileTabBar({ accountHref, isAuthenticated }: MobileTabBarProps) {
	const pathname = usePathname();
	const { locale, t } = useAppPreferences();

	const tabs = [
		{ href: "/", label: t("nav.home"), icon: Home },
		{ href: "/catalog", label: locale === "id" ? "Resep" : "Recipes", icon: Coffee },
		isAuthenticated
			? { href: "/brew-log", label: locale === "id" ? "Catatan" : "Log", icon: NotebookPen }
			: { href: "/blog", label: t("nav.blog"), icon: BookOpen },
		{ href: "/forum", label: t("nav.forum"), icon: MessagesSquare },
		isAuthenticated
			? { href: accountHref, label: locale === "id" ? "Akun" : "Account", icon: UserRound }
			: { href: "/login", label: t("nav.login"), icon: UserRound },
	];

	return (
		<nav
			aria-label={locale === "id" ? "Navigasi utama" : "Primary"}
			className="fixed inset-x-0 bottom-0 z-30 border-t bg-(--surface)/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
		>
			<ul className="mx-auto grid max-w-xl grid-cols-5">
				{tabs.map((tab) => {
					const active = isActivePath(pathname, tab.href);
					const Icon = tab.icon;
					return (
						<li key={tab.href}>
							<Link
								href={tab.href}
								aria-current={active ? "page" : undefined}
								className={cn(
									"flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold",
									active ? "text-(--espresso)" : "text-(--muted)",
								)}
							>
								<span
									className={cn(
										"flex h-7 w-12 items-center justify-center rounded-full transition-colors",
										active && "bg-(--crema)/35",
									)}
								>
									<Icon size={19} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
								</span>
								{tab.label}
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
