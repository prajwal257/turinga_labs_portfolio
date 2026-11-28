import React from 'react';
import styles from './HeroWorkstation.module.scss';

export default function HeroWorkstation() {
  return (
    <div className={styles.WorkstationContainer} aria-hidden="true">
      <img
        src="/assets/workstation.svg"
        alt="Interactive Developer Workstation Animation"
        className={styles.WorkstationSVG}
      />
    </div>
  );
}
