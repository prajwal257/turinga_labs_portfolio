"use client";

import { useState } from "react";
import styles from "./ContactForm.module.scss";

export default function ContactForm() {
  const [status, setStatus] = useState("idle"); // idle | sending | success | error
  const [resultMessage, setResultMessage] = useState("");

  const onSubmit = async (event) => {
    event.preventDefault();
    const form = event.target;
    setStatus("sending");
    setResultMessage("");

    const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;
    if (!accessKey) {
      setStatus("error");
      setResultMessage(
        "Form is not configured (missing NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY)."
      );
      return;
    }

    const formData = new FormData(event.target);
    formData.append("access_key", accessKey);

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        setStatus("success");
        setResultMessage("Thanks! Your message has been sent.");
        form.reset();
      } else {
        setStatus("error");
        setResultMessage(data.message || "Something went wrong. Please try again.");
      }
    } catch {
      setStatus("error");
      setResultMessage("Network error. Please try again.");
    }
  };

  return (
    <form className={styles.ContactForm} onSubmit={onSubmit}>
      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>Name</span>
          <input type="text" name="name" required placeholder="Your name" />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Email</span>
          <input type="email" name="email" required placeholder="you@example.com" />
        </label>
      </div>
      <label className={styles.field}>
        <span className={styles.label}>Message</span>
        <textarea
          name="message"
          required
          rows={4}
          placeholder="Tell me what you have in mind..."
        />
      </label>
      {/* Honeypot to help filter spam */}
      <input type="checkbox" name="botcheck" style={{ display: "none" }} />
      <button type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Sending..." : "Send Message"}
      </button>
      {resultMessage && (
        <p className={status === "success" ? styles.success : styles.error} role="status">
          {resultMessage}
        </p>
      )}
    </form>
  );
}
