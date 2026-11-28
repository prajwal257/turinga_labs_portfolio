"use client";

import { ReactLenis } from "@studio-freight/react-lenis";
import Navbar from "../../../components/Navbar/Navbar";
import Footer from "../../../components/Footer/Footer";
import HeroContact from "../../../components/HeroContact/HeroContact";

export default function ProjectsClient() {
  return (
    <ReactLenis root>
      <div className="font-[family-name:var(--font-geist-sans)] RootElement">
        <Navbar />
        <HeroContact />
        <Footer />
      </div>
    </ReactLenis>
  );
}
