"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface InstallAppButtonProps {
	locale: "en" | "id";
}

function isStandaloneMode() {
	const mediaStandalone =
		typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches;
	const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
	return mediaStandalone || navigatorStandalone;
}

function isIOSSafari() {
	const userAgent = navigator.userAgent;
	const isIos =
		/iPhone|iPad|iPod/.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
	const isSafari = /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
	return isIos && isSafari;
}

export function InstallAppButton({ locale }: InstallAppButtonProps) {
	const [standalone, setStandalone] = useState(true);
	const [iosSafari, setIosSafari] = useState(false);
	const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

	useEffect(() => {
		const standaloneMode = isStandaloneMode();
		setStandalone(standaloneMode);
		setIosSafari(!standaloneMode && isIOSSafari());

		function handleBeforeInstallPrompt(event: Event) {
			event.preventDefault();
			if (isStandaloneMode()) return;
			setInstallPrompt(event as BeforeInstallPromptEvent);
		}

		function handleAppInstalled() {
			setStandalone(true);
			setInstallPrompt(null);
		}

		window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
		window.addEventListener("appinstalled", handleAppInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
			window.removeEventListener("appinstalled", handleAppInstalled);
		};
	}, []);

	async function promptToInstall() {
		if (!installPrompt) return;
		const prompt = installPrompt;
		setInstallPrompt(null);
		try {
			await prompt.prompt();
			await prompt.userChoice;
		} catch {}
	}

	if (standalone) return null;
	if (installPrompt) {
		return (
			<Button type="button" variant="outline" size="sm" onClick={() => void promptToInstall()}>
				{locale === "id" ? "Pasang aplikasi" : "Install app"}
			</Button>
		);
	}
	if (iosSafari) {
		return (
			<p className="max-w-xs text-sm text-(--muted)">
				{locale === "id"
					? "Di iPhone, ketuk Bagikan lalu Tambahkan ke Layar Utama."
					: "On iPhone, tap Share and then Add to Home Screen."}
			</p>
		);
	}

	return null;
}
