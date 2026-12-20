"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
	BrewStepsEditor,
	type EditableBrewStep,
	toEditableSteps,
	toStepPayload,
} from "@/components/forms/brew-steps-editor";
import { useAppPreferences } from "@/components/providers/app-preferences-provider";
import { Button } from "@/components/ui/button";
import { DeleteModal } from "@/components/ui/delete-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { Select } from "@/components/ui/select";
import { normalizeRecommendedMethods } from "@/lib/brew-catalog";
import { type BrewStepRow, generateFallbackSteps, toBrewSteps, toPositiveNumber } from "@/lib/brew-guide";
import { DEFAULT_BREW_IMAGE_URL, isManagedBrewImageUrl, resolveBrewImageUrl } from "@/lib/brew-images";
import { BREW_METHODS, isListedBrewMethod, normalizeBrewMethod } from "@/lib/brew-methods";
import type { BrewRecommendedMethod, BrewStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface BrewFormProps {
	mode: "create" | "edit";
	brewId?: string;
	redirectPath?: string;
	initialSteps?: BrewStepRow[];
	initialValues?: {
		name?: string;
		brew_method?: string;
		coffee_beans?: string;
		brand_roastery?: string;
		water_type?: string;
		water_ppm?: number;
		temperature?: number;
		temperature_unit?: "C" | "F";
		grind_size?: string;
		grind_clicks?: number | null;
		brew_time_seconds?: number;
		coffee_dose_grams?: number | string | null;
		water_grams?: number | string | null;
		yield_servings?: number | null;
		notes?: string;
		image_url?: string | null;
		image_alt?: string | null;
		bean_process?: string | null;
		recommended_methods?: string[] | null;
		tags?: string[] | null;
		status?: BrewStatus;
	};
}

type ImageMode = "upload" | "url";
const OTHER_METHOD = "__other__";
const RECOMMENDED_METHOD_VALUES: BrewRecommendedMethod[] = ["espresso", "cold_brew", "pour_over"];

function toTagInput(tags: string[] | null | undefined) {
	if (!Array.isArray(tags)) return "";
	return tags.join(", ");
}

function resolveDefaultImageMode(imageUrl: string) {
	if (!imageUrl) return "url" as const;
	return isManagedBrewImageUrl(imageUrl) ? ("upload" as const) : ("url" as const);
}

function isValidImageUrl(value: string) {
	try {
		const parsed = new URL(value);
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}

export function BrewForm({ mode, brewId, redirectPath = "/me", initialSteps, initialValues }: BrewFormProps) {
	const { locale } = useAppPreferences();
	const router = useRouter();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [isUploadingImage, setIsUploadingImage] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [imageError, setImageError] = useState<string | null>(null);

	const defaults = useMemo(
		() => ({
			name: initialValues?.name ?? "",
			brewMethod: normalizeBrewMethod(initialValues?.brew_method ?? "Pour Over"),
			coffeeBeans: initialValues?.coffee_beans ?? "",
			brandRoastery: initialValues?.brand_roastery ?? "",
			waterType: initialValues?.water_type ?? "Filtered",
			waterPpm: initialValues?.water_ppm ?? 120,
			temperature: initialValues?.temperature ?? 93,
			temperatureUnit: initialValues?.temperature_unit ?? "C",
			grindSize: initialValues?.grind_size ?? "Medium",
			grindClicks: initialValues?.grind_clicks ?? "",
			brewTimeSeconds: initialValues?.brew_time_seconds ?? 180,
			coffeeDoseGrams: toPositiveNumber(initialValues?.coffee_dose_grams) ?? (initialValues ? "" : 15),
			waterGrams: toPositiveNumber(initialValues?.water_grams) ?? (initialValues ? "" : 250),
			yieldServings: initialValues?.yield_servings ?? (initialValues ? "" : 1),
			notes: initialValues?.notes ?? "",
			imageUrl: initialValues?.image_url?.trim() ?? "",
			imageAlt: initialValues?.image_alt?.trim() ?? "",
			beanProcess: initialValues?.bean_process?.trim() ?? "",
			recommendedMethods: normalizeRecommendedMethods(initialValues?.recommended_methods),
			tags: toTagInput(initialValues?.tags),
			status: initialValues?.status ?? "draft",
		}),
		[initialValues],
	);

	const [stage, setStage] = useState(0);
	const [notes, setNotes] = useState(defaults.notes);
	const [imageAlt, setImageAlt] = useState(defaults.imageAlt);
	const [beanProcess, setBeanProcess] = useState(defaults.beanProcess);
	const [brewMethod, setBrewMethod] = useState(defaults.brewMethod);
	const [isCustomMethod, setIsCustomMethod] = useState(!isListedBrewMethod(defaults.brewMethod));
	const [recommendedMethods, setRecommendedMethods] = useState<BrewRecommendedMethod[]>(defaults.recommendedMethods);
	const [imageMode, setImageMode] = useState<ImageMode>(resolveDefaultImageMode(defaults.imageUrl));
	const [imageUrlInput, setImageUrlInput] = useState(
		resolveDefaultImageMode(defaults.imageUrl) === "url" ? defaults.imageUrl : "",
	);
	const [uploadedImageUrl, setUploadedImageUrl] = useState(
		resolveDefaultImageMode(defaults.imageUrl) === "upload" ? defaults.imageUrl : "",
	);
	const [tagsInput, setTagsInput] = useState(defaults.tags);
	const [steps, setSteps] = useState<EditableBrewStep[]>(() => toEditableSteps(toBrewSteps(initialSteps)));
	const formRef = useRef<HTMLFormElement>(null);

	function suggestSteps() {
		const form = formRef.current;
		if (!form) return;
		const values = new FormData(form);
		setSteps(
			toEditableSteps(
				generateFallbackSteps(
					{
						brewMethod: String(values.get("brewMethod") ?? ""),
						brewTimeSeconds: Number(values.get("brewTimeSeconds")) || 180,
						waterGrams: toPositiveNumber(values.get("waterGrams")),
						coffeeDoseGrams: toPositiveNumber(values.get("coffeeDoseGrams")),
					},
					locale,
				),
			),
		);
	}

	useEffect(() => {
		const nextMode = resolveDefaultImageMode(defaults.imageUrl);
		setNotes(defaults.notes);
		setImageAlt(defaults.imageAlt);
		setBeanProcess(defaults.beanProcess);
		setBrewMethod(defaults.brewMethod);
		setIsCustomMethod(!isListedBrewMethod(defaults.brewMethod));
		setRecommendedMethods(defaults.recommendedMethods);
		setImageMode(nextMode);
		setImageUrlInput(nextMode === "url" ? defaults.imageUrl : "");
		setUploadedImageUrl(nextMode === "upload" ? defaults.imageUrl : "");
		setTagsInput(defaults.tags);
	}, [defaults]);

	const selectedImageUrl = imageMode === "upload" ? uploadedImageUrl.trim() : imageUrlInput.trim();
	const imagePreviewUrl = resolveBrewImageUrl(selectedImageUrl || null);
	const hasCustomImage = selectedImageUrl.length > 0;

	async function uploadImageFile(file: File, kind: "primary" | "grind_reference") {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("kind", kind);

		return fetch("/api/brews/image", {
			method: "POST",
			body: formData,
		}).catch(() => null);
	}

	async function onUploadImage(event: React.ChangeEvent<HTMLInputElement>) {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = "";
		if (!file) return;

		setIsUploadingImage(true);
		setImageError(null);
		setError(null);

		const response = await uploadImageFile(file, "primary");
		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string }) : null;
			setImageError(
				body?.error ??
					(locale === "id" ? "Gagal mengunggah gambar. Coba lagi." : "Could not upload image. Please try again."),
			);
			setIsUploadingImage(false);
			return;
		}

		const body = (await response.json().catch(() => ({}))) as { image_url?: string };
		if (!body.image_url) {
			setImageError(locale === "id" ? "Respons upload tidak valid." : "Invalid upload response.");
			setIsUploadingImage(false);
			return;
		}

		setUploadedImageUrl(body.image_url);
		setImageMode("upload");
		setIsUploadingImage(false);
	}

	async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setIsSubmitting(true);
		setError(null);
		setImageError(null);

		const formData = new FormData(event.currentTarget);
		const normalizedImageUrl = selectedImageUrl.trim();
		const normalizedImageAlt = imageAlt.trim();
		const tags = tagsInput
			.split(",")
			.map((tag) => tag.trim().toLowerCase())
			.filter((tag, index, arr) => tag.length > 0 && arr.indexOf(tag) === index)
			.slice(0, 10);

		if (imageMode === "upload" && !normalizedImageUrl) {
			setError(
				locale === "id"
					? "Unggah gambar terlebih dahulu atau pilih mode URL."
					: "Upload an image first or switch to URL mode.",
			);
			setIsSubmitting(false);
			return;
		}

		if (imageMode === "url" && normalizedImageUrl.length > 0 && !isValidImageUrl(normalizedImageUrl)) {
			setError(locale === "id" ? "URL gambar tidak valid." : "Image URL is invalid.");
			setIsSubmitting(false);
			return;
		}

		const payload = {
			name: String(formData.get("name") ?? ""),
			brewMethod: String(formData.get("brewMethod") ?? ""),
			beanProcess: beanProcess.trim().length > 0 ? beanProcess.trim() : null,
			coffeeBeans: String(formData.get("coffeeBeans") ?? ""),
			brandRoastery: String(formData.get("brandRoastery") ?? ""),
			waterType: String(formData.get("waterType") ?? ""),
			waterPpm: Number(formData.get("waterPpm") ?? 0),
			temperature: Number(formData.get("temperature") ?? 0),
			temperatureUnit: String(formData.get("temperatureUnit") ?? "C"),
			grindSize: String(formData.get("grindSize") ?? ""),
			grindClicks: formData.get("grindClicks") ? Number(formData.get("grindClicks")) : null,
			brewTimeSeconds: Number(formData.get("brewTimeSeconds") ?? 0),
			coffeeDoseGrams: toPositiveNumber(formData.get("coffeeDoseGrams")),
			waterGrams: toPositiveNumber(formData.get("waterGrams")),
			yieldServings: toPositiveNumber(formData.get("yieldServings")),
			steps: toStepPayload(steps, locale),
			notes: notes,
			imageUrl: normalizedImageUrl.length > 0 ? normalizedImageUrl : null,
			imageAlt: normalizedImageUrl.length > 0 && normalizedImageAlt.length > 0 ? normalizedImageAlt : null,
			recommendedMethods,
			tags,
			status: String(formData.get("status") ?? "draft"),
		};

		const response = await fetch(mode === "create" ? "/api/brews" : `/api/brews/${brewId}`, {
			method: mode === "create" ? "POST" : "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(payload),
		}).catch(() => null);

		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string }) : null;
			setError(body?.error ?? (locale === "id" ? "Tidak dapat menyimpan racikan." : "Unable to save brew."));
			setIsSubmitting(false);
			return;
		}

		router.push(redirectPath);
		router.refresh();
	}

	async function onDeleteBrew() {
		if (mode !== "edit" || !brewId) return;

		setIsDeleting(true);
		setError(null);

		const response = await fetch(`/api/brews/${brewId}`, { method: "DELETE" }).catch(() => null);
		if (!response?.ok) {
			const body = response ? ((await response.json().catch(() => ({}))) as { error?: string }) : null;
			setError(body?.error ?? (locale === "id" ? "Tidak dapat menghapus racikan." : "Unable to delete brew."));
			setIsDeleting(false);
			setDeleteOpen(false);
			return;
		}

		router.push(redirectPath);
		router.refresh();
	}

	const stageLabels =
		locale === "id" ? ["Dasar", "Takaran", "Langkah", "Terbitkan"] : ["Basics", "Amounts", "Steps", "Publish"];

	// Phones show one stage at a time. Hidden stages stay mounted so their values are still submitted.
	function stageClass(index: number) {
		return `space-y-4 rounded-2xl border bg-(--surface) p-4 sm:p-5${index === stage ? "" : " max-md:hidden"}`;
	}

	function goToStage(index: number) {
		setStage(index);
		formRef.current?.scrollIntoView({ block: "start" });
	}

	function onNextStage() {
		const fields = formRef.current?.querySelectorAll<HTMLInputElement>(
			`[data-stage="${stage}"] :is(input, select, textarea)`,
		);
		for (const field of fields ?? []) {
			if (!field.reportValidity()) return;
		}
		goToStage(stage + 1);
	}

	// A required field on a hidden stage cannot show its message, so open that stage and ask again.
	function onInvalidField(event: React.FormEvent<HTMLFormElement>) {
		const field = event.target as HTMLInputElement;
		// The browser reports every invalid field in order. Only the first one decides which stage opens.
		if (field !== formRef.current?.querySelector(":is(input, select, textarea):invalid")) return;
		const fieldStage = Number(field.closest<HTMLElement>("[data-stage]")?.dataset.stage ?? stage);
		if (fieldStage === stage) return;
		event.preventDefault();
		setStage(fieldStage);
		requestAnimationFrame(() => field.reportValidity());
	}

	return (
		<>
			<form
				ref={formRef}
				onSubmit={onSubmit}
				onInvalidCapture={onInvalidField}
				className="scroll-mt-24 space-y-5 rounded-3xl border bg-(--surface-elevated) p-4 sm:p-6"
			>
				<ol className="grid grid-cols-4 gap-1 md:hidden">
					{stageLabels.map((label, index) => (
						<li key={label}>
							<button
								type="button"
								onClick={() => goToStage(index)}
								aria-current={index === stage ? "step" : undefined}
								className={`flex w-full flex-col items-center gap-1 rounded-2xl px-1 py-2 text-xs font-semibold ${
									index === stage ? "bg-(--espresso) text-(--surface-elevated)" : "text-(--muted)"
								}`}
							>
								<span className="tabular-nums">{index + 1}</span>
								<span>{label}</span>
							</button>
						</li>
					))}
				</ol>

				<section data-stage={0} className={stageClass(0)}>
					<div>
						<h3 className="font-heading text-xl text-(--espresso)">
							{locale === "id" ? "Info Dasar Brew" : "Basic Brew Info"}
						</h3>
						<p className="text-xs text-(--muted)">
							{locale === "id" ? "Isi nama brew dan informasi kopi utama." : "Set the brew name and core coffee details."}
						</p>
					</div>
					<div className="grid gap-4">
						<div className="grid gap-2">
							<Label htmlFor="name">{locale === "id" ? "Nama Racikan" : "Brew Name"}</Label>
							<Input id="name" name="name" defaultValue={defaults.name} required />
						</div>
						<div className="grid gap-4 md:grid-cols-2">
							<div className="grid gap-2">
								<Label htmlFor="coffeeBeans">{locale === "id" ? "Biji Kopi" : "Coffee Beans"}</Label>
								<Input id="coffeeBeans" name="coffeeBeans" defaultValue={defaults.coffeeBeans} required />
							</div>
							<div className="grid gap-2">
								<Label htmlFor="brandRoastery">{locale === "id" ? "Merek / Roastery" : "Brand / Roastery"}</Label>
								<Input id="brandRoastery" name="brandRoastery" defaultValue={defaults.brandRoastery} required />
							</div>
						</div>
					</div>
				</section>

				<section data-stage={0} className={stageClass(0)}>
					<div>
						<h3 className="font-heading text-xl text-(--espresso)">
							{locale === "id" ? "Metadata Bean dan Metode" : "Bean/Method Metadata"}
						</h3>
						<p className="text-xs text-(--muted)">
							{locale === "id"
								? "Atur metode seduh, proses bean, dan rekomendasi metode terbaik."
								: "Set brew method, bean process, and recommended serving methods."}
						</p>
					</div>
					<div className="grid gap-4 md:grid-cols-2">
						<div className="grid gap-2">
							<Label htmlFor="brewMethod">{locale === "id" ? "Metode Seduh" : "Brew Method"}</Label>
							<Select
								id="brewMethod"
								value={isCustomMethod ? OTHER_METHOD : brewMethod}
								onChange={(event) => {
									const next = event.target.value;
									setIsCustomMethod(next === OTHER_METHOD);
									setBrewMethod(next === OTHER_METHOD ? "" : next);
								}}
							>
								{BREW_METHODS.map((method) => (
									<option key={method} value={method}>
										{method}
									</option>
								))}
								<option value={OTHER_METHOD}>{locale === "id" ? "Lainnya" : "Other"}</option>
							</Select>
							{isCustomMethod ? (
								<Input
									id="brewMethodCustom"
									aria-label={locale === "id" ? "Nama metode seduh" : "Brew method name"}
									placeholder={locale === "id" ? "Tulis nama metode" : "Type the method name"}
									value={brewMethod}
									onChange={(event) => setBrewMethod(event.currentTarget.value)}
									minLength={2}
									maxLength={80}
									required
								/>
							) : null}
							<input type="hidden" name="brewMethod" value={brewMethod} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="beanProcess">{locale === "id" ? "Proses Bean (Opsional)" : "Bean Process (Optional)"}</Label>
							<Input
								id="beanProcess"
								name="beanProcess"
								value={beanProcess}
								onChange={(event) => setBeanProcess(event.currentTarget.value)}
								placeholder={locale === "id" ? "washed, natural, honey, anaerobic..." : "washed, natural, honey, anaerobic..."}
								maxLength={120}
							/>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="recommendedMethods">{locale === "id" ? "Rekomendasi Metode" : "Method Recommendations"}</Label>
						<select
							id="recommendedMethods"
							multiple
							value={recommendedMethods}
							onChange={(event) => {
								const values = Array.from(event.currentTarget.selectedOptions)
									.map((option) => option.value as BrewRecommendedMethod)
									.filter((value) => RECOMMENDED_METHOD_VALUES.includes(value));
								setRecommendedMethods(Array.from(new Set(values)));
							}}
							className="min-h-28 w-full rounded-xl border bg-(--surface-elevated) px-3 py-2 text-sm text-foreground transition hover:border-(--accent)/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)/25"
						>
							<option value="espresso">{locale === "id" ? "Espresso" : "Espresso"}</option>
							<option value="cold_brew">{locale === "id" ? "Cold Brew" : "Cold Brew"}</option>
							<option value="pour_over">{locale === "id" ? "Pour Over" : "Pour Over"}</option>
						</select>
						<p className="text-xs text-(--muted)">
							{locale === "id"
								? "Pilih satu atau lebih metode (Ctrl/Cmd + klik)."
								: "Pick one or more methods (Ctrl/Cmd + click)."}
						</p>
					</div>
				</section>

				<section data-stage={1} className={stageClass(1)}>
					<div>
						<h3 className="font-heading text-xl text-(--espresso)">
							{locale === "id" ? "Parameter Seduh" : "Brew Parameters"}
						</h3>
						<p className="text-xs text-(--muted)">
							{locale === "id"
								? "Detail air, suhu, gilingan, dan durasi untuk resep yang konsisten."
								: "Configure water, temperature, grind, and timing for a consistent recipe."}
						</p>
					</div>
					<div className="grid gap-4 md:grid-cols-3">
						<div className="grid gap-2">
							<Label htmlFor="waterType">{locale === "id" ? "Jenis Air" : "Water Type"}</Label>
							<Input id="waterType" name="waterType" defaultValue={defaults.waterType} required />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="waterPpm">Water PPM</Label>
							<Input id="waterPpm" name="waterPpm" type="number" defaultValue={defaults.waterPpm} required />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="temperature">{locale === "id" ? "Suhu" : "Temperature"}</Label>
							<Input
								id="temperature"
								name="temperature"
								type="number"
								step="0.1"
								defaultValue={defaults.temperature}
								required
							/>
						</div>
					</div>
					<div className="grid gap-4 md:grid-cols-3">
						<div className="grid gap-2">
							<Label htmlFor="temperatureUnit">{locale === "id" ? "Unit Suhu" : "Temp Unit"}</Label>
							<Select id="temperatureUnit" name="temperatureUnit" defaultValue={defaults.temperatureUnit}>
								<option value="C">Celsius</option>
								<option value="F">Fahrenheit</option>
							</Select>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="grindSize">{locale === "id" ? "Ukuran Giling" : "Grind Size"}</Label>
							<Input id="grindSize" name="grindSize" defaultValue={defaults.grindSize} required />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="grindClicks">{locale === "id" ? "Klik Grinder (Opsional)" : "Grind Clicks (Optional)"}</Label>
							<Input id="grindClicks" name="grindClicks" type="number" defaultValue={defaults.grindClicks || ""} />
						</div>
					</div>
					<div className="grid gap-4 md:grid-cols-2">
						<div className="grid gap-2">
							<Label htmlFor="brewTimeSeconds">{locale === "id" ? "Waktu Seduh (Detik)" : "Brew Time (Seconds)"}</Label>
							<Input
								id="brewTimeSeconds"
								name="brewTimeSeconds"
								type="number"
								defaultValue={defaults.brewTimeSeconds}
								min={10}
								max={86400}
								required
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="yieldServings">{locale === "id" ? "Porsi (Opsional)" : "Servings (Optional)"}</Label>
							<Input
								id="yieldServings"
								name="yieldServings"
								type="number"
								min={1}
								max={50}
								defaultValue={defaults.yieldServings}
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="coffeeDoseGrams">{locale === "id" ? "Takaran Kopi (g)" : "Coffee Dose (g)"}</Label>
							<Input
								id="coffeeDoseGrams"
								name="coffeeDoseGrams"
								type="number"
								inputMode="decimal"
								min={0.1}
								max={2000}
								step="0.1"
								defaultValue={defaults.coffeeDoseGrams}
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="waterGrams">{locale === "id" ? "Jumlah Air (g)" : "Water Amount (g)"}</Label>
							<Input
								id="waterGrams"
								name="waterGrams"
								type="number"
								inputMode="decimal"
								min={1}
								max={20000}
								step="0.1"
								defaultValue={defaults.waterGrams}
							/>
						</div>
					</div>
					<p className="text-xs text-(--muted)">
						{locale === "id"
							? "Takaran kopi dan air dipakai untuk rasio, skala porsi, dan panduan seduh."
							: "Coffee dose and water amount drive the ratio, serving scaler and brew guide."}
					</p>
				</section>

				<section data-stage={2} className={stageClass(2)}>
					<div>
						<h3 className="font-heading text-xl text-(--espresso)">{locale === "id" ? "Langkah Seduh" : "Brew Steps"}</h3>
						<p className="text-xs text-(--muted)">
							{locale === "id"
								? "Penyeduh mengikuti langkah ini satu per satu dengan timer."
								: "Brewers follow these one at a time with a timer."}
						</p>
					</div>
					<BrewStepsEditor locale={locale} steps={steps} onChange={setSteps} onSuggest={suggestSteps} />
				</section>

				<section data-stage={3} className={stageClass(3)}>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<h3 className="font-heading text-xl text-(--espresso)">
								{locale === "id" ? "Gambar dan Media" : "Image/Media"}
							</h3>
							<p className="text-xs text-(--muted)">
								{locale === "id"
									? "Pilih tepat satu sumber: unggah gambar atau masukkan URL (contoh: Unsplash)."
									: "Choose exactly one source: upload an image or use an external URL (for example, Unsplash)."}
							</p>
						</div>
						<div className="inline-flex rounded-lg border bg-(--surface-elevated) p-1">
							<button
								type="button"
								onClick={() => setImageMode("upload")}
								className={cn(
									"rounded-md px-3 py-1.5 text-sm font-semibold",
									imageMode === "upload" ? "bg-(--espresso) text-(--surface-elevated)" : "text-(--muted)",
								)}
							>
								{locale === "id" ? "Upload" : "Upload"}
							</button>
							<button
								type="button"
								onClick={() => setImageMode("url")}
								className={cn(
									"rounded-md px-3 py-1.5 text-sm font-semibold",
									imageMode === "url" ? "bg-(--espresso) text-(--surface-elevated)" : "text-(--muted)",
								)}
							>
								URL
							</button>
						</div>
					</div>

					{imageMode === "upload" ? (
						<div className="space-y-2">
							<label className="inline-flex cursor-pointer items-center rounded-full border px-4 py-2 text-sm font-semibold hover:bg-(--sand)/15">
								<input
									type="file"
									accept="image/jpeg,image/png,image/webp"
									onChange={onUploadImage}
									disabled={isUploadingImage || isSubmitting || isDeleting}
									className="hidden"
								/>
								{isUploadingImage
									? locale === "id"
										? "Mengunggah..."
										: "Uploading..."
									: locale === "id"
										? "Unggah Gambar"
										: "Upload Image"}
							</label>
							<p className="text-xs text-(--muted)">
								{locale === "id" ? "Format JPG/PNG/WEBP, maks 5MB." : "JPG/PNG/WEBP up to 5MB."}
							</p>
						</div>
					) : (
						<div className="space-y-2">
							<Label htmlFor="imageUrl">{locale === "id" ? "URL Gambar (Unsplash)" : "Image URL (Unsplash)"}</Label>
							<Input
								id="imageUrl"
								value={imageUrlInput}
								onChange={(event) => setImageUrlInput(event.currentTarget.value)}
								placeholder={DEFAULT_BREW_IMAGE_URL}
							/>
						</div>
					)}

					<div className="grid gap-4 lg:grid-cols-[1fr_220px]">
						<div className="space-y-2">
							<Label htmlFor="imageAlt">{locale === "id" ? "Alt Gambar (Opsional)" : "Image Alt (Optional)"}</Label>
							<Input
								id="imageAlt"
								value={imageAlt}
								onChange={(event) => setImageAlt(event.currentTarget.value)}
								disabled={!hasCustomImage}
								placeholder={locale === "id" ? "Contoh: V60 di meja kayu." : "Example: V60 setup on a wooden table."}
							/>
						</div>
						<div className="flex items-end justify-start lg:justify-end">
							{hasCustomImage ? (
								<Button
									type="button"
									size="sm"
									variant="ghost"
									onClick={() => (imageMode === "upload" ? setUploadedImageUrl("") : setImageUrlInput(""))}
								>
									{locale === "id" ? "Hapus Gambar" : "Clear Image"}
								</Button>
							) : null}
						</div>
					</div>

					<div className="space-y-2">
						<div className="relative aspect-video overflow-hidden rounded-2xl border bg-(--surface-elevated)">
							<Image
								src={imagePreviewUrl}
								alt={imageAlt || defaults.name || "Brew image"}
								fill
								sizes="(max-width: 768px) 100vw, 800px"
								className="object-cover"
							/>
						</div>
						<p className="text-xs text-(--muted)">
							{hasCustomImage
								? locale === "id"
									? "Pratinjau gambar brew."
									: "Brew image preview."
								: locale === "id"
									? "Belum ada gambar khusus, memakai fallback Unsplash."
									: "No custom image yet, using Unsplash fallback."}
						</p>
					</div>

					{imageError ? <p className="text-sm text-(--danger)">{imageError}</p> : null}
				</section>

				<section data-stage={3} className={stageClass(3)}>
					<div>
						<h3 className="font-heading text-xl text-(--espresso)">
							{locale === "id" ? "Catatan, Status, dan Tag" : "Notes + Status + Tags"}
						</h3>
					</div>
					<div className="grid gap-4 md:grid-cols-[1fr_220px]">
						<div className="grid gap-2">
							<Label htmlFor="tags">{locale === "id" ? "Tag (pisahkan dengan koma)" : "Tags (comma-separated)"}</Label>
							<Input
								id="tags"
								name="tags"
								value={tagsInput}
								onChange={(event) => setTagsInput(event.currentTarget.value)}
								placeholder={locale === "id" ? "v60, fruity, light-roast" : "v60, fruity, light-roast"}
								maxLength={320}
							/>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="status">Status</Label>
							<Select id="status" name="status" defaultValue={defaults.status}>
								<option value="draft">{locale === "id" ? "Draft" : "Draft"}</option>
								<option value="published">{locale === "id" ? "Publik" : "Published"}</option>
								<option value="hidden">{locale === "id" ? "Disembunyikan" : "Hidden"}</option>
							</Select>
						</div>
					</div>
					<div className="grid gap-2">
						<Label htmlFor="notes">{locale === "id" ? "Catatan" : "Notes"}</Label>
						<RichTextEditor id="notes" name="notes" value={notes} onChange={setNotes} maxPlainTextLength={5000} />
					</div>
				</section>

				<div className="flex items-center justify-between gap-3 md:hidden">
					<Button type="button" variant="outline" onClick={() => goToStage(stage - 1)} disabled={stage === 0}>
						{locale === "id" ? "Kembali" : "Back"}
					</Button>
					<Button type="button" variant="secondary" onClick={onNextStage} disabled={stage === stageLabels.length - 1}>
						{locale === "id" ? "Lanjut" : "Next"}
					</Button>
				</div>

				{error ? <p className="text-sm text-(--danger)">{error}</p> : null}

				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						{mode === "edit" ? (
							<Button
								type="button"
								variant="destructive"
								onClick={() => setDeleteOpen(true)}
								disabled={isSubmitting || isDeleting}
							>
								{locale === "id" ? "Hapus Racikan" : "Delete Brew"}
							</Button>
						) : null}
					</div>
					<div className="flex items-center gap-3">
						<Button type="button" variant="ghost" onClick={() => router.back()} disabled={isSubmitting || isDeleting}>
							{locale === "id" ? "Batal" : "Cancel"}
						</Button>
						<Button disabled={isSubmitting || isUploadingImage || isDeleting} type="submit">
							{isSubmitting
								? locale === "id"
									? "Menyimpan..."
									: "Saving..."
								: mode === "create"
									? locale === "id"
										? "Buat Racikan"
										: "Create Brew"
									: locale === "id"
										? "Perbarui Racikan"
										: "Update Brew"}
						</Button>
					</div>
				</div>
			</form>

			<DeleteModal
				open={deleteOpen}
				onClose={() => setDeleteOpen(false)}
				onConfirm={onDeleteBrew}
				isSubmitting={isDeleting}
				title={locale === "id" ? "Hapus Racikan" : "Delete Brew"}
				description={
					locale === "id"
						? "Racikan ini akan dihapus permanen beserta data turunannya."
						: "This brew will be permanently deleted along with related review data."
				}
				confirmLabel={locale === "id" ? "Hapus" : "Delete"}
			/>
		</>
	);
}
