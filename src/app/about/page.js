import AboutClient from "./AboutClient";

export const metadata = {
  title: "About Me",
  description:
    "Learn more about Prajwal Dwivedi — AI Engineer at L&T and former Automation Consultant at IBM. Background, technical expertise in Agentic AI and Distributed Systems, and engineering education.",
  alternates: {
    canonical: "https://prajwal257.github.io/turinga_labs_portfolio/about",
  },
  openGraph: {
    title: "About Me | Prajwal Dwivedi",
    description:
      "Learn more about Prajwal Dwivedi — AI Engineer at L&T and former Automation Consultant at IBM. Background, technical expertise, and engineering education.",
    url: "https://prajwal257.github.io/turinga_labs_portfolio/about",
  },
};

export default function AboutPage() {
  return <AboutClient />;
}
