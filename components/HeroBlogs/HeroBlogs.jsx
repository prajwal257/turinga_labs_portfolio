import React from 'react';
import styles from "./HeroBlogs.module.scss";
import HeroBlog from '../HeroBlog/HeroBlog';
import blogIndex from '../../src/data/blogs/index.json';
import Link from 'next/link';

function Blogs() {
  return (
    <div className={styles.HeroBlogs}>
      <div className={styles.SectionHeader}>
        <div>
          <h3>Featured Insights</h3>
          <p>Technical deep dives into machine learning, systems architecture, and generative AI.</p>
        </div>
        <Link href="/blogs" className={styles.ViewAllLink}>
          View all posts <span>→</span>
        </Link>
      </div>
      <div className={styles.BlogsContent}>
        {blogIndex.map((blog, index) => (
          <HeroBlog key={blog.slug || index} {...blog} index={index} />
        ))}
      </div>
    </div>
  );
}

export default Blogs;
