-- Split the single "frameworks" category into "frameworks-frontend" and "frameworks-backend",
-- with one subcategory per language. Old subcategory ids were: css, react, svelte, tanstack,
-- other-frontend, mobile, node, go, rust. Tauri is a desktop-app framework, not a Rust web
-- framework, so it moves to the frontend side with the other cross-platform toolkits.
UPDATE `repos`
SET
	`category` = CASE
		WHEN `full_name_key` = 'tauri-apps/tauri' THEN 'frameworks-frontend'
		WHEN `subcategory` IN ('css', 'react', 'svelte', 'tanstack', 'other-frontend', 'mobile', 'vue', 'angular', 'rust-frontend', 'python-frontend') THEN 'frameworks-frontend'
		ELSE 'frameworks-backend'
	END,
	`subcategory` = CASE
		WHEN `full_name_key` = 'tauri-apps/tauri' THEN 'mobile-and-desktop'
		WHEN `subcategory` = 'mobile' THEN 'mobile-and-desktop'
		WHEN `subcategory` IN ('css', 'react', 'svelte', 'tanstack', 'other-frontend', 'vue', 'angular', 'rust-frontend', 'python-frontend', 'node', 'go', 'rust', 'php', 'python', 'ruby', 'java-kotlin', 'csharp-dotnet', 'elixir') THEN `subcategory`
		ELSE 'other-backend'
	END
WHERE `category` = 'frameworks';
--> statement-breakpoint
-- Frameworks also used to have a second home under developer-tools. Those four subcategories are
-- gone, so any row still using them would be unreachable in the UI and would break label lookups.
-- No rows use them in the shipped seed; this only matters for a database where the staged
-- scripts/data/frameworks-*.json import had already been run.
UPDATE `repos`
SET
	`category` = CASE `subcategory`
		WHEN 'backend-and-web-frameworks' THEN 'frameworks-backend'
		ELSE 'frameworks-frontend'
	END,
	`subcategory` = CASE `subcategory`
		WHEN 'backend-and-web-frameworks' THEN 'other-backend'
		WHEN 'mobile-and-desktop-app-frameworks' THEN 'mobile-and-desktop'
		ELSE 'other-frontend'
	END
WHERE `category` = 'developer-tools'
	AND `subcategory` IN ('frontend-frameworks', 'backend-and-web-frameworks', 'mobile-and-desktop-app-frameworks', 'state-forms-and-data-libraries');
