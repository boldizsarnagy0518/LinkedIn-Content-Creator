import type { Metadata } from "next";
import { ServiceWorkerRegister } from "@/app/_components/service-worker-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ContentOps", template: "%s | ContentOps" },
  description: "Személyes szerkesztő LinkedIn-bejegyzésekhez.",
  applicationName: "ContentOps"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="hu" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const t=localStorage.getItem('contentops:theme');document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch{}`
          }}
        />
      </head>
      <body>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
