import React from 'react';
import Link from 'next/link';
import styles from './FeaturedPost.module.scss';
import blogIndex from '../../src/data/blogs/index.json';

function FeaturedPost() {
  const post = blogIndex[0];
  if (!post) return null;

  return (
    <section className={styles.FeaturedPost}>
      <Link href={`/blogs/${post.slug}`} className={styles.FeaturedCard}>
        <div className={styles.FeaturedImage}>
          <img src={post.coverImage} alt={post.title} />
        </div>
        <div className={styles.FeaturedBody}>
          <div className={styles.FeaturedTag}>Featured Post</div>
          <h2>{post.title}</h2>
          <p className={styles.FeaturedSubtitle}>{post.subtitle}</p>
          <div className={styles.FeaturedMeta}>
            <span>{post.date}</span>
            <span>•</span>
            <span>{post.duration}</span>
            <span>•</span>
            <span>{post.tags.slice(0, 3).join(' · ')}</span>
          </div>
          <span className={styles.ReadMore}>Read the full post <span>→</span></span>
        </div>
      </Link>
    </section>
  );
}

export default FeaturedPost;
