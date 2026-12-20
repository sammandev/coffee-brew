import Image from "next/image";
import Link from "next/link";
import { MobileNavMenu } from "@/components/layout/mobile-nav-menu";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { NavLinks } from "@/components/layout/nav-links";
import { NavbarMessages } from "@/components/layout/navbar-messages";
import { NavbarNotifications } from "@/components/layout/navbar-notifications";
import { PreferenceControls } from "@/components/layout/preference-controls";
import { UserProfileMenu } from "@/components/layout/user-profile-menu";
import { getServerI18n } from "@/lib/i18n/server";
import { getSiteSettings } from "@/lib/site-settings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** `tabBar` adds the phone and tablet bottom navigation; pages with their own bottom bar leave it off. */
export async function SiteHeader({ tabBar = false }: { tabBar?: boolean }) {
	const supabase = await createSupabaseServerClient();
	const [{ t }, settings] = await Promise.all([getServerI18n(), getSiteSettings()]);

	const {
		data: { user },
	} = await supabase.auth.getUser();

	const [{ data: profile }, roleLookup] = await Promise.all([
		user
			? supabase
					.from("profiles")
					.select("display_name, avatar_url")
					.eq("id", user.id)
					.maybeSingle<{ avatar_url: string | null; display_name: string | null }>()
			: Promise.resolve({ data: null }),
		user
			? supabase.rpc("user_role", {
					user_id: user.id,
				})
			: Promise.resolve({ data: "user" as const }),
	]);

	const role = roleLookup.data ?? "user";
	const displayName = profile?.display_name?.trim() || user?.email?.split("@")[0] || "User";

	return (
		<>
			<header className="sticky top-0 z-40 border-b bg-(--background)/85 backdrop-blur-md">
				<div className="mx-auto flex w-full max-w-7xl items-center h-16 justify-between gap-3 px-4 sm:px-6 lg:px-8">
					<div className="flex min-w-0 items-center gap-6">
						<Link href="/" className="flex min-w-0 items-center gap-2 rounded-full py-1 pr-2">
							<Image src="/coffee-brew-mark.svg" alt={settings.app_name} width={32} height={32} />
							<span className="truncate font-heading text-xl text-(--espresso) sm:text-2xl">{settings.app_name}</span>
						</Link>

						<nav className="hidden items-center gap-1 text-sm font-medium text-(--muted) lg:flex">
							<NavLinks baseLinks={settings.navbar_links} />
						</nav>
					</div>

					<div className="hidden items-center gap-2 lg:flex">
						<PreferenceControls />

						{!user ? (
							<>
								<Link
									href="/login"
									className="rounded-full px-4 py-2 text-sm font-semibold text-(--espresso) transition hover:bg-(--sand)/30"
								>
									{t("nav.login")}
								</Link>
								{settings.enable_signup && (
									<Link
										href="/signup"
										className="rounded-full bg-(--espresso) px-4 py-2 text-sm font-semibold text-(--surface-elevated) transition hover:opacity-90"
									>
										{t("nav.signup")}
									</Link>
								)}
							</>
						) : (
							<>
								<NavbarMessages userId={user.id} />
								<NavbarNotifications userId={user.id} />
								<UserProfileMenu
									accountRole={role}
									displayName={displayName}
									email={user.email ?? ""}
									avatarUrl={profile?.avatar_url ?? null}
									labels={{
										dashboard: t("nav.dashboard"),
										brewLog: t("nav.brewLog"),
										profileSettings: t("nav.profileSettings"),
										signOut: t("nav.signout"),
									}}
								/>
							</>
						)}
					</div>

					<div className="flex items-center gap-2 lg:hidden">
						{user ? (
							<UserProfileMenu
								accountRole={role}
								displayName={displayName}
								email={user.email ?? ""}
								avatarUrl={profile?.avatar_url ?? null}
								labels={{
									dashboard: t("nav.dashboard"),
									brewLog: t("nav.brewLog"),
									profileSettings: t("nav.profileSettings"),
									signOut: t("nav.signout"),
								}}
							/>
						) : null}
						<MobileNavMenu
							menuLabel={t("nav.menu")}
							loginLabel={t("nav.login")}
							signupLabel={t("nav.signup")}
							enableSignup={settings.enable_signup}
							isAuthenticated={Boolean(user)}
							userId={user?.id ?? null}
							navbarLinks={settings.navbar_links}
						/>
					</div>
				</div>
			</header>
			{/* Outside the header: its backdrop filter would otherwise anchor this fixed bar to the header. */}
			{tabBar ? (
				<MobileTabBar isAuthenticated={Boolean(user)} accountHref={role === "user" ? "/me" : "/dashboard"} />
			) : null}
		</>
	);
}
