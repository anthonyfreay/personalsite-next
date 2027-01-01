'use client';

import Image from 'next/image';
import ContactForm from '@/components/ContactForm';
import styles from './ContactClient.module.css';

export default function ContactClient() {
  return (
    <div className={styles.page}>
      {/* This order is the stacked one; the wide layout places each by name. */}
      <div className={styles.form}>
        <ContactForm />
      </div>

      <Image
        src="/me/A7406500.jpg"
        alt="Anthony Freay"
        width={400}
        height={533}
        className={styles.profileImage}
        loading="eager"
        sizes="(min-width: 900px) 320px, 260px"
      />

      <div className={styles.intro}>
        <p>
          <b>Anthony Freay</b> (he/they) is a <b>New York</b> photographer with an
          appreciation for fleeting, once-in-a-lifetime moments.
        </p>

        <p>
          He works closely with clients to create honest, clean and exciting
          imagery.
        </p>

        <p>Now booking. Use the form or reach out by email.</p>
      </div>
    </div>
  );
}
