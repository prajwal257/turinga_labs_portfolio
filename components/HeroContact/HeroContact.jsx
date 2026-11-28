import React from 'react'
import ContactForm from '../ContactForm/ContactForm';
import styles from './HeroContact.module.scss';

function HeroContact() {
  return (
    <div className={styles.HeroContact}>
        <div className={styles.contactForm}>
            <h4>Let's build something<br />remarkable together.</h4>
            <ContactForm />
        </div>
    </div>
  )
}

export default HeroContact
