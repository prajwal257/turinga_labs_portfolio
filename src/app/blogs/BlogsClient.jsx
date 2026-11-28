"use client";

import React, { useState, useMemo } from "react";
import { ReactLenis } from "@studio-freight/react-lenis";
import Navbar from "../../../components/Navbar/Navbar";
import Footer from "../../../components/Footer/Footer";
import HeroContact from "../../../components/HeroContact/HeroContact";
import HeroBlog from "../../../components/HeroBlog/HeroBlog";
import blogIndex from "../../data/blogs/index.json";
import styles from "./page.module.scss";

export default function BlogsClient() {
  const [selectedTag, setSelectedTag] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Collect all unique tags across all posts
  const allTags = useMemo(() => {
    const tagSet = new Set();
    blogIndex.forEach((blog) => {
      if (Array.isArray(blog.tags)) {
        blog.tags.forEach((tag) => tagSet.add(tag));
      }
    });
    return ["All", ...Array.from(tagSet)];
  }, []);

  // Filter posts based on selected tag and search query
  const filteredBlogs = useMemo(() => {
    return blogIndex.filter((blog) => {
      const matchesTag =
        selectedTag === "All" ||
        (Array.isArray(blog.tags) && blog.tags.includes(selectedTag));

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        blog.title?.toLowerCase().includes(query) ||
        blog.subtitle?.toLowerCase().includes(query) ||
        blog.excerpt?.toLowerCase().includes(query) ||
        (Array.isArray(blog.tags) &&
          blog.tags.some((t) => t.toLowerCase().includes(query)));

      return matchesTag && matchesSearch;
    });
  }, [selectedTag, searchQuery]);

  return (
    <ReactLenis root>
      <div className="font-[family-name:var(--font-geist-sans)] RootElement">
        <Navbar />

        <main className={styles.BlogsPageContainer}>
          <header className={styles.HeroHeader}>
            <span className={styles.PageBadge}>Articles & Technical Insights</span>
            <h1>Engineering & AI Blog</h1>
            <p>
              In-depth writeups on distributed machine learning, generative architectures,
              systems design, and end-to-end AI engineering.
            </p>
          </header>

          <section className={styles.FilterBar} aria-label="Article Filters">
            <div className={styles.SearchWrapper}>
              <input
                type="text"
                placeholder="Search articles by title, topic, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search articles"
              />
            </div>

            <div className={styles.TagsContainer} role="toolbar" aria-label="Tag filters">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  className={`${styles.TagButton} ${
                    selectedTag === tag ? styles.ActiveTag : ""
                  }`}
                  onClick={() => setSelectedTag(tag)}
                  aria-pressed={selectedTag === tag}
                >
                  {tag}
                </button>
              ))}
            </div>
          </section>

          <div className={styles.ResultsCount} aria-live="polite">
            Showing {filteredBlogs.length} of {blogIndex.length} articles
          </div>

          {filteredBlogs.length > 0 ? (
            <div className={styles.BlogGrid}>
              {filteredBlogs.map((blog, index) => (
                <HeroBlog
                  key={blog.slug || index}
                  {...blog}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className={styles.NoResults}>
              <h4>No articles match your criteria</h4>
              <p>Try searching for a different keyword or resetting your filter.</p>
              <button
                onClick={() => {
                  setSelectedTag("All");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </button>
            </div>
          )}
        </main>

        <HeroContact />
        <Footer />
      </div>
    </ReactLenis>
  );
}
