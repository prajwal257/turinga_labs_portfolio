"use client";

import { ReactLenis } from "@studio-freight/react-lenis";
import Navbar from "../../../components/Navbar/Navbar";
import Footer from "../../../components/Footer/Footer";
import HeroContact from "../../../components/HeroContact/HeroContact";
import AboutHeroSection from "../../../components/AboutHeroSection/AboutHeroSection";
import AboutEducation from "../../../components/AboutEducation/AboutEducation";

export default function AboutClient() {
  return (
    <ReactLenis root>
      <div className="font-[family-name:var(--font-geist-sans)] RootElement">
        <Navbar />
        <AboutHeroSection />
        <AboutEducation />
        <HeroContact />
        <Footer />
      </div>
    </ReactLenis>
  );
}
