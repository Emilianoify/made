import {
  DM_Sans,
  Geist,
  Geist_Mono,
  Inter,
  Lora,
  Nunito,
  Playfair_Display,
  Poppins,
} from "next/font/google";
import type { FontKey } from "@/constants/fonts";

/*
 * Every option writes the same `--font-sans` variable, so the root layout
 * switches fonts by applying one class — nothing else in the app changes.
 * Fonts are downloaded at build time and self-hosted. Only the default is
 * preloaded: preloading all of them would make every visitor download seven
 * fonts to use one.
 */
const geist = Geist({ variable: "--font-sans", subsets: ["latin"] });
const inter = Inter({ variable: "--font-sans", subsets: ["latin"], preload: false });
const dmSans = DM_Sans({ variable: "--font-sans", subsets: ["latin"], preload: false });
const poppins = Poppins({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  preload: false,
});
const nunito = Nunito({ variable: "--font-sans", subsets: ["latin"], preload: false });
const lora = Lora({ variable: "--font-sans", subsets: ["latin"], preload: false });
const playfair = Playfair_Display({ variable: "--font-sans", subsets: ["latin"], preload: false });

export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const FONTS: Record<FontKey, { variable: string; style: { fontFamily: string } }> = {
  geist,
  inter,
  "dm-sans": dmSans,
  poppins,
  nunito,
  lora,
  "playfair-display": playfair,
};
