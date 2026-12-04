import type { Metadata, Viewport } from "next";
import "@fontsource-variable/quicksand";
import "./globals.css";

export const metadata: Metadata = {
  title: "Leads — Iago",
  description: "Painel de leads com funil visual",
};

export const viewport: Viewport = {
  themeColor: "#0a1014",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Aplica o tema salvo antes de pintar a tela (evita piscar) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("leads-iago:settings:v1")||"{}");if(s.tema==="claro")document.documentElement.dataset.theme="light"}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col" suppressHydrationWarning>{children}</body>
    </html>
  );
}
