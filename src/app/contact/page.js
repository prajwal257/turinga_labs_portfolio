import ContactClient from "./ContactClient";
import { SITE_URL } from "../../lib/site";

export const metadata = {
  title: "Contact",
  description:
    "Get in touch with Prajwal Dwivedi — AI Engineer specializing in Agentic AI, Generative AI, and Distributed Systems. Available for collaborations, consulting, and engineering discussions.",
  alternates: {
    canonical: `${SITE_URL}/contact/`,
  },
  openGraph: {
    title: "Contact | Prajwal Dwivedi",
    description:
      "Get in touch with Prajwal Dwivedi — AI Engineer specializing in Agentic AI, Generative AI, and Distributed Systems.",
    url: `${SITE_URL}/contact/`,
  },
};

export default function ContactPage() {
  return <ContactClient />;
}
