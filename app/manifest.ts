import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ContentOps",
    short_name: "ContentOps",
    description: "Személyes szerkesztő LinkedIn-bejegyzésekhez.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6fa",
    theme_color: "#3846b9",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }]
  };
}
