"use client";

import { useEffect, useState } from "react";
import { listSavedRecipes, type SavedRecipe } from "@/lib/offline-recipes";

interface OfflineRecipeListProps {
	locale: "en" | "id";
}

export function OfflineRecipeList({ locale }: OfflineRecipeListProps) {
	const [recipes, setRecipes] = useState<SavedRecipe[] | null>(null);

	useEffect(() => {
		let mounted = true;
		void listSavedRecipes().then((savedRecipes) => {
			if (mounted) setRecipes(savedRecipes);
		});

		return () => {
			mounted = false;
		};
	}, []);

	if (!recipes) return null;

	if (recipes.length === 0) {
		return (
			<p className="rounded-2xl border bg-(--surface-elevated) px-4 py-4 text-sm text-(--muted)">
				{locale === "id"
					? "Belum ada resep tersimpan. Buka resep lalu ketuk Simpan untuk offline saat terhubung."
					: "No saved recipes yet. Open a recipe and tap Save for offline while you are connected."}
			</p>
		);
	}

	return (
		<ul className="grid gap-3">
			{recipes.map((recipe) => {
				const recipeHref = `/brew/${encodeURIComponent(recipe.id)}`;
				const guideHref = `${recipeHref}/guide`;

				return (
					<li
						key={recipe.id}
						className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-(--surface-elevated) px-4 py-3"
					>
						<a href={recipeHref} className="font-semibold text-(--espresso) hover:underline">
							{recipe.name}
						</a>
						<a href={guideHref} className="rounded-full border px-4 py-2 text-sm font-semibold text-(--accent)">
							{locale === "id" ? "Seduh" : "Brew"}
						</a>
					</li>
				);
			})}
		</ul>
	);
}
