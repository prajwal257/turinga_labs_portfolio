"use client";

import { ReactLenis } from "@studio-freight/react-lenis";
import Navbar from "../../components/Navbar/Navbar";
import HeroSection from "../../components/HeroSection/HeroSection";
import HeroNote from "../../components/HeroNote/HeroNote";
import BackgroundCursor from "../../components/BackgroundCursor/BackgroundCursor";
import HeroExperiences from "../../components/HeroExperiences/HeroExperiences";
import HeroBusinessImpact from "../../components/HeroBusinessImpact/HeroBusinessImpact";
import HeroProjects from "../../components/HeroProjects/HeroProjects";
import HeroCertifications from "../../components/HeroCretifications/HeroCertifications";
import Footer from "../../components/Footer/Footer";
import HeroContact from "../../components/HeroContact/HeroContact";
import PreLoader3 from "../../components/PreLoader3/PreLoader3";

export default function HomeClient() {
  return (
    <ReactLenis root>
      <div className="font-[family-name:var(--font-geist-sans)] RootElement">
        <PreLoader3 />
        <BackgroundCursor />
        <Navbar />
        <HeroSection />
        <HeroNote />
        <HeroExperiences />
        <HeroBusinessImpact />
        <HeroProjects />
        <HeroCertifications />
        <HeroContact />
        <Footer />
      </div>
    </ReactLenis>
  );
}
