import ContactClient from "./ContactClient";

export const metadata = {
  title: "Contact",
  description:
    "Get in touch with Prajwal Dwivedi — AI Engineer specializing in Agentic AI, Generative AI, and Distributed Systems. Available for collaborations, consulting, and engineering discussions.",
  alternates: {
    canonical: "https://prajwal257.github.io/turinga_labs_portfolio/contact",
  },
  openGraph: {
    title: "Contact | Prajwal Dwivedi",
    description:
      "Get in touch with Prajwal Dwivedi — AI Engineer specializing in Agentic AI, Generative AI, and Distributed Systems.",
    url: "https://prajwal257.github.io/turinga_labs_portfolio/contact",
  },
};

export default function ContactPage() {
  return <ContactClient />;
}
