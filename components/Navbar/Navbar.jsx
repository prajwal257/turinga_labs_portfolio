"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./Navbar.module.scss";

export default function Navbar() {
  const [theme, setTheme] = useState("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Read current theme already applied by inline head script or storage
    const currentAttr = document.documentElement.getAttribute("data-theme");
    const savedTheme = localStorage.getItem("portfolio-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initialTheme = currentAttr || savedTheme || (prefersDark ? "dark" : "light");

    setTheme(initialTheme);
    document.documentElement.setAttribute("data-theme", initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");
    document.documentElement.classList.toggle("light", initialTheme === "light");

    // Keep tabs/windows synchronized
    const handleStorage = (e) => {
      if (e.key === "portfolio-theme" && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
        document.documentElement.setAttribute("data-theme", e.newValue);
        document.documentElement.classList.toggle("dark", e.newValue === "dark");
        document.documentElement.classList.toggle("light", e.newValue === "light");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    document.documentElement.classList.toggle("light", nextTheme === "light");
    try {
      localStorage.setItem("portfolio-theme", nextTheme);
    } catch (e) {}
    window.dispatchEvent(new CustomEvent("theme-change", { detail: { theme: nextTheme } }));
  };

  return (
    <div className={styles.navbar}>
      <div className="leftSideMenu">
        <Link href="/" className={styles.NavbarElement}>
          Home
        </Link>
        <Link href="/about" className={styles.NavbarElement}>
          About
        </Link>
        <Link href="/blogs" className={styles.NavbarElement}>
          Blogs
        </Link>
      </div>

      <div className={styles.rightControls}>
        {/* Resume Download Button with Download Icon */}
        <a
          href="/resume.pdf"
          download="Prajwal_Resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.ResumeButton}
          title="Download Résumé"
        >
          <svg
            className={styles.DownloadIcon}
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Download Résumé</span>
        </a>

        {/* Theme Switcher Button - Very Right */}
        <button
          type="button"
          onClick={toggleTheme}
          className={styles.ThemeToggle}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {mounted ? (
            theme === "dark" ? (
              // In dark mode: Show Sun icon to switch to light mode
              <svg
                className={styles.ThemeIcon}
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              // In light mode: Show Moon icon to switch to dark mode
              <svg
                className={styles.ThemeIcon}
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )
          ) : (
            <span style={{ width: 18, height: 18, display: "inline-block" }} />
          )}
        </button>
      </div>
    </div>
  );
}
