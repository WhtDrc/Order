"use client";

import { useState } from "react";
import styles from "./pricing.module.css";
import { DEMO_URL } from "@/lib/demo-url";

const features = [
  "QR Self-Ordering untuk pelanggan dine-in",
  "Pre-Order dengan jadwal pengambilan",
  "Menu digital yang mudah diakses",
  "Informasi pesanan melalui WhatsApp",
  "Alur pesanan lebih terstruktur untuk merchant",
];

function Logo() {
  return (
    <a href="/company" className={styles.logo} aria-label="Q-Order Company Profile">
      <span className={styles.logoMark}>Q</span>
      <span>ORDER</span>
    </a>
  );
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>;
}

export default function PricingPage() {
  const [annual, setAnnual] = useState(false);
  const price = annual ? "144.000" : "15.000";
  const period = annual ? "/tahun" : "/bulan";
  const whatsappUrl = "https://wa.me/6282310002562?text=Halo%20Q-Order%2C%20saya%20tertarik%20berlangganan%20layanan%20Q-Order.";

  return (
    <main id="top" className={styles.page}>
      <header className={styles.navWrap}>
        <nav className={styles.nav} aria-label="Main navigation">
          <Logo />
          <div className={styles.navLinks}>
            <a href="/company">Company</a>
            <a href="/company#features">Features</a>
            <a href="/pricing" aria-current="page" className={styles.activeLink}>Pricing</a>
          </div>
          <a className={styles.navCta} href={DEMO_URL} target="_blank" rel="noopener noreferrer">
            Try Demo <ArrowIcon />
          </a>
          <details className={styles.mobileMenu}>
            <summary aria-label="Open navigation"><span></span><span></span></summary>
            <div className={styles.mobilePanel}>
              <a href="/company">Company</a>
              <a href="/company#features">Features</a>
              <a href="/pricing">Pricing</a>
              <a className={styles.mobileCta} href={DEMO_URL} target="_blank" rel="noopener noreferrer">
                Try Demo <ArrowIcon />
              </a>
            </div>
          </details>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.eyebrow}><span className={styles.pulse} /> SIMPLE PRICING, BETTER ORDERING</div>
          <h1>Invest in a smoother<br /><em>way to take orders.</em></h1>
          <p>Satu paket untuk membantu UMKM kuliner beralih dari pencatatan manual ke pemesanan digital yang lebih cepat, praktis, dan terorganisir.</p>
          <a href="#plans" className={styles.heroLink}>Explore pricing <span>↓</span></a>
        </div>
        <div className={styles.heroDecoration} aria-hidden="true"><span>Q</span><b>ORDER</b><i></i></div>
      </section>

      <section id="plans" className={styles.pricingSection}>
        <div className={styles.sectionIntro}>
          <span className={styles.sectionEyebrow}>01 — OUR PRICING</span>
          <h2>Simple plan.<br /><em>Clear value.</em></h2>
          <p>Mulai gunakan Q-Order dengan biaya berlangganan yang terjangkau untuk bisnis F&amp;B.</p>
        </div>

        <div className={styles.billingRow}>
          <span className={!annual ? styles.billingActive : ""}>Monthly</span>
          <button
            type="button"
            className={`${styles.billingSwitch} ${annual ? styles.billingAnnual : ""}`}
            role="switch"
            aria-checked={annual}
            aria-label="Toggle annual billing"
            onClick={() => setAnnual((value) => !value)}
          ><span /></button>
          <span className={annual ? styles.billingActive : ""}>Yearly</span>
          <span className={styles.discount}>SAVE 20%</span>
        </div>

        <article className={styles.planCard}>
          <div className={styles.planMain}>
            <div className={styles.planTopline}><span className={styles.planTag}>Q-ORDER SUBSCRIPTION</span><span className={styles.planNumber}>01 / PLAN</span></div>
            <h3>All-in-one<br /><em>Ordering Plan.</em></h3>
            <p className={styles.planDescription}>Semua fitur inti Q-Order untuk membantu operasional pemesanan bisnis kuliner berjalan lebih rapi.</p>
            <div className={styles.priceBlock}>
              <span className={styles.currency}>Rp</span>
              <strong>{price}</strong>
              <span className={styles.period}>{period}</span>
            </div>
            {annual ? (
              <p className={styles.priceNote}>Setara <b>Rp12.000/bulan</b> · Hemat Rp36.000 dibanding pembayaran bulanan selama 12 bulan.</p>
            ) : (
              <p className={styles.priceNote}>Fleksibel, bayar setiap bulan.</p>
            )}
            <a className={styles.primaryButton} href={whatsappUrl} target="_blank" rel="noreferrer">Hubungi Kami untuk Berlangganan <ArrowIcon /></a>
            <span className={styles.billingFootnote}>{annual ? "Ditagihkan Rp144.000 untuk 12 bulan." : "Ditagihkan Rp15.000 setiap bulan."}</span>
          </div>
          <div className={styles.planDetails}>
            <div className={styles.includedHeading}><span>WHAT&apos;S INCLUDED</span><span className={styles.includedRule}></span></div>
            <ul>
              {features.map((feature) => <li key={feature}><span className={styles.check}>✓</span>{feature}</li>)}
            </ul>
            <div className={styles.planFoot}>
              <span>DESIGNED FOR</span>
              <p>Warung makan · Café · Kantin · Food court · UMKM F&amp;B</p>
            </div>
          </div>
        </article>
        <p className={styles.pricingDisclaimer}>Harga yang ditampilkan merupakan biaya langganan platform Q-Order per merchant. Hubungi tim Q-Order untuk informasi aktivasi dan detail layanan.</p>
      </section>

      <section className={styles.valueSection}>
        <div className={styles.valueHeader}>
          <span className={styles.sectionEyebrow}>02 — WHY Q-ORDER</span>
          <h2>Less queue.<br /><em>More control.</em></h2>
        </div>
        <div className={styles.valueGrid}>
          <article><span>01</span><h3>QR Self-Ordering</h3><p>Pelanggan dapat memindai QR Code, membuka menu, dan mengirim pesanan langsung dari smartphone.</p></article>
          <article><span>02</span><h3>Pre-Order</h3><p>Pelanggan bisa memesan lebih awal dan menentukan waktu pengambilan sesuai jadwal merchant.</p></article>
          <article><span>03</span><h3>WhatsApp Integration</h3><p>Informasi detail pesanan dan instruksi pembayaran dapat diteruskan melalui WhatsApp.</p></article>
        </div>
      </section>

      <section className={styles.ctaSection}>
        <div className={styles.ctaCard}>
          <span className={styles.sectionEyebrow}>READY TO GET STARTED?</span>
          <h2>Make every order<br /><em>count.</em></h2>
          <p>Mulai sederhanakan proses pemesanan dan bantu kelola operasional F&amp;B dengan Q-Order.</p>
          <div className={styles.ctaActions}>
            <a className={styles.lightButton} href={whatsappUrl} target="_blank" rel="noreferrer">
              <p style={{ color: 'black' }}>Talk to our team <ArrowIcon /></p>
            </a>
            <a className={styles.backLink} href="/company">Explore Company Profile <span>↗</span></a>
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div><Logo /><p>Digital ordering platform for modern F&amp;B.</p></div>
          <div className={styles.footerLinks}><span>EXPLORE</span><a href="/company">Company Profile</a><a href="/company#features">Features</a><a href={DEMO_URL} target="_blank" rel="noopener noreferrer">
                Live Demo
              </a></div>
          <div className={styles.footerLinks}><span>CONTACT</span><a href={whatsappUrl} target="_blank" rel="noreferrer">WhatsApp: 0823-1000-2562</a><a href="mailto:nabil.alzik@gmail.com">Email the team</a></div>
        </div>
        <div className={styles.footerBottom}><span>© 2026 Q-Order. All rights reserved.</span><a href="#top">Back to top ↑</a></div>
      </footer>
    </main>
  );
}
