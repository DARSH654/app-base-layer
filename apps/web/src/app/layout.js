import { Outfit } from "next/font/google";
import { LanguageProvider } from "@/context/LanguageContext";
import { ThemeProvider } from "@/context/ThemeContext";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata = {
  metadataBase: new URL("https://offguard.ai"),
  title: "Off Guard AI — 1-Tap Viral Photo Transformations",
  description: "Transform your photos with 35mm Flash, Hinge Candid, Golden Hour, and Old Money aesthetic styles.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={outfit.variable} suppressHydrationWarning>
      <body className="bg-white dark:bg-[#121212] text-zinc-900 dark:text-zinc-100 antialiased min-h-screen w-full relative selection:bg-[#937abd] selection:text-white transition-colors duration-200">
        <LanguageProvider>
          <ThemeProvider>
            {children}
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
