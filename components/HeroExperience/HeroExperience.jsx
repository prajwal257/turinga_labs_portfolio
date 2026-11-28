import React from 'react';
import styles from './HeroExperience.module.scss';

function HeroExperience({
  firmName,
  title,
  time,
  location,
  copy,
  copyLong,
  skills,
  logo,
  clientLogo,
  clientName,
  index
}) {
  const companyLogo = logo || `/assets/logo-${index + 1}.png`;

  return (
    <div className={styles.Experience} id={`Experience-${index + 1}`}>
      <div className={styles.ExperienceHeader}>
        <div className={styles.ExperienceImageContainer}>
          <img src={companyLogo} alt={firmName} className={styles.MainLogo} />
        </div>

        {clientLogo && (
          <div className={styles.ClientPartnerBadge}>
            <span className={styles.PartnerArrow}>→</span>
            <div className={styles.ClientLogoContainer} title={clientName || "Client Partner"}>
              <img src={clientLogo} alt={clientName || "Client Partner"} className={styles.ClientLogo} />
            </div>
          </div>
        )}
      </div>

      <div className={styles.ExperienceContent}>
        <h2>{title}</h2>
        <div className={styles.line2}>
          <h3>{firmName}</h3>
          <p className={styles.time}>{time}</p>
        </div>
        <div className={styles.copyDesc}>
          <p className={styles.copy}>{copy}</p>
          <p className={styles.copyLong}>{copyLong}</p>
        </div>
      </div>
    </div>
  );
}

export default HeroExperience;
