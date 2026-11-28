import styles from "./HeroExperiences.module.scss";
import HeroExperience from "../HeroExperience/HeroExperience";

function HeroExperiences() {
  const experiences = [
    {
      firmName: "Larsen & Toubro (L&T)",
      title: "AI Engineer",
      time: "Apr 2026 – Present",
      location: "Mumbai",
      logo: "/assets/lt-logo.png",
      clientLogo: "/assets/samsung-logo.png",
      clientName: "Client: Samsung",
      copy: "As an AI Engineer at L&T, day-to-day operations involve understanding strategic AI use cases, managing existing enterprise solutions, and developing AI-native applications.",
      copyLong: "Architecting and delivering agentic AI systems and generative AI solutions for our key enterprise client Samsung, focusing on autonomous multi-agent workflows, model orchestration, and production-grade deployment.",
      skills: "Agentic AI; Generative AI; AI-Native Apps; Python; LLMs;"
    },
    {
      firmName: "IBM India Pvt. Ltd.",
      title: "Automation Consultant: RPA Developer",
      time: "Dec 2023 – Apr 2026",
      location: "Mumbai",
      logo: "/assets/logo-1.png",
      clientLogo: "/assets/sunpharma-logo.png",
      clientName: "Domain: Healthcare (Sun Pharma)",
      copy: "At IBM, worked in the healthcare domain with Sun Pharma, developing an AI-driven pipeline that ingests FDA/EMA regulatory docs, parses and normalizes clinical trial data, and powers a RAG system for pharma R&D.",
      copyLong: "My work focused on building PDF-to-structured-text pipelines, biomedical entity extraction, high-dimensional vector embeddings, and interactive query dashboards enabling analysts to query drug discovery data in seconds. Also delivered 14+ automations cutting manual reporting.",
      skills: "RAG Pipelines; Healthcare AI; Python; UiPath; Regulatory Analytics;"
    },
    {
      firmName: "Dashamlav.in",
      title: "Full Stack Developer",
      time: "Oct 2023 – Nov 2023",
      location: "Kanpur",
      logo: "/assets/logo-2.png",
      copy: "I developed a fast, SEO-optimized website with Next.js and SCSS, focusing on performance, accessibility, and clean UX.",
      copyLong: "The site improved search visibility and doubled traffic in three months, while automated deployments made it easy to update and maintain.",
      skills: "JavaScript; Next.js; SCSS; REST APIs;"
    },
    {
      firmName: "Petlet.ai",
      title: "Machine Learning Engineer",
      time: "Mar 2023 – Sep 2023",
      location: "Remote",
      logo: "/assets/logo-3.png",
      copy: "At PETLET I built an end-to-end ML pipeline for pet health prediction, covering data collection, TensorFlow training, and FastAPI inference APIs.",
      copyLong: "Deployed predictive services on AWS with monitoring, integrated outputs into the product frontend, and iterated using vet feedback. The system achieved ~80% accuracy on validation sets and supported early health recommendations.",
      skills: "Python; TensorFlow; Scikit-learn; FastAPI; AWS;"
    }
  ];

  return (
    <div className={styles.HeroExperiences}>
      <h3>Work Experiences:</h3>
      <div className={styles.ExperiencesList}>
        {experiences.map((experience, index) => (
          <HeroExperience
            key={index}
            {...experience}
            index={index}
            className={styles.experienceContainer}
          />
        ))}
      </div>
    </div>
  );
}

export default HeroExperiences;
