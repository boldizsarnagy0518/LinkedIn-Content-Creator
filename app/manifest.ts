import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ContentOps",
    short_name: "ContentOps",
    description: "Személyes szerkesztő LinkedIn-bejegyzésekhez.",
    start_url: "/",
    shortcuts: [{ name: "Gyors jegyzet", url: "/?note=1" }, { name: "Új ötlet", url: "/?capture=1" }],
    display: "standalone",
    background_color: "#f5f6fa",
    theme_color: "#3846b9",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }]
  };
}
