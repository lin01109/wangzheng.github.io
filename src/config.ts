import type {
	ExpressiveCodeConfig,
	LicenseConfig,
	ProfileConfig,
	SiteConfig,
} from "./types/config";

export const siteConfig: SiteConfig = {
	title: "文章",
	subtitle: "",
	lang: "zh_CN",
	favicon: [{ src: "/sprout.svg", sizes: "any" }],
};

export const profileConfig: ProfileConfig = {
	avatar: "",
	name: "",
	bio: "",
	links: [],
};

export const licenseConfig: LicenseConfig = {
	enable: false,
	name: "",
	url: "",
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	theme: "github-light",
};
