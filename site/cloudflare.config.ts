import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "koyun-takip",
		compatibilityDate: "2026-12-15",
		workersDev: false,
		assets: {
			notFoundHandling: "single-page-application",
		},
		domains: [
			"koyun.halid.dev",
		],
	},
});
