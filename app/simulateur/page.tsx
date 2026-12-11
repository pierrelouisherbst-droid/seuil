import type { Metadata } from "next";
import Simulateur from "./Simulateur";

export const metadata: Metadata = { title: "Seuil · Simulateur" };

export default function Page() {
  return <Simulateur />;
}
