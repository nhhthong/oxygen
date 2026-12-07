'use client';

import {HStack, Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {rtlStyles} from '@astryxdesign/core/utils';
import {ArrowRightIcon} from '@heroicons/react/20/solid';
import Link from 'next/link';
import {useTranslations} from 'next-intl';
import {GITHUB_URL} from '@/lib/links';
import {Features} from '@/components/landing/Features';
import {SelfHost} from '@/components/landing/SelfHost';
import {Footer} from '@/components/landing/Footer';
import styles from '@/components/landing/landing.module.css';

const IMAGE_URL = '/landing/screenshot.jpg';

function OxygenMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="currentColor" />
      <circle cx="12" cy="12" r="5" stroke="var(--color-surface-primary)" strokeWidth="2.2" />
    </svg>
  );
}

export default function LandingPage() {
  const t = useTranslations('Landing.hero');
  const tNav = useTranslations('Landing.nav');
  const tLogin = useTranslations('Login');

  return (
    <Layout
      content={
        <>
          <header className={styles.header}>
            <div className={styles.headerInner}>
              <Link href="/" className={styles.brand}>
                <OxygenMark />
                <span>Oxygen</span>
              </Link>
              <nav className={styles.navLinks} aria-label="Primary">
                <a href="#features" className={styles.navLink}>
                  {tNav('features')}
                </a>
                <a href="#self-host" className={styles.navLink}>
                  {tNav('selfHost')}
                </a>
                <a href={GITHUB_URL} className={styles.navLink}>
                  GitHub
                </a>
              </nav>
              <div className={styles.navActions}>
                <Button label={tNav('login')} variant="ghost" size="sm" href="/login" />
                <Button label={tLogin('signUp')} variant="primary" size="sm" href="/signup" />
              </div>
            </div>
          </header>

          <div className={styles.canvas}>
            <div className={styles.gridBackdrop} aria-hidden="true" />
            <LayoutContent role="main" padding={6}>
              <div className={styles.mainStack}>
                <section className={`${styles.page} ${styles.heroSection}`}>
                  <div className={styles.heroTop}>
                    <span className={styles.badge}>
                      <span className={styles.badgeDot} aria-hidden="true" />
                      <span>{t('badge')}</span>
                    </span>
                    <h1 className={styles.heroTitle}>{t('title')}</h1>
                    <p className={styles.heroSubtitle}>{t('subtitle')}</p>
                    <div className={styles.heroCtas}>
                      <HStack gap={3} wrap="wrap">
                        <Button label={t('getStarted')} variant="primary" href="/signup" />
                        <Button
                          label={t('github')}
                          variant="secondary"
                          href={GITHUB_URL}
                          endContent={
                            <Icon
                              icon={ArrowRightIcon}
                              size="sm"
                              color="inherit"
                              xstyle={rtlStyles.mirror}
                            />
                          }
                        />
                      </HStack>
                    </div>
                  </div>

                <div className={styles.heroStage}>
                  <div className={styles.heroFrame}>
                    <div className={styles.frameBar} aria-hidden="true">
                      <span className={styles.frameDots}>
                        <span className={styles.frameDot} />
                        <span className={styles.frameDot} />
                        <span className={styles.frameDot} />
                      </span>
                      <span className={styles.frameUrl}>oxygen.app / acme / board</span>
                      <span style={{width: 24}} />
                    </div>
                    <AspectRatio ratio={16 / 9}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- static product capture */}
                      <img
                        className={styles.heroImage}
                        src={IMAGE_URL}
                        alt={t('screenshotAlt')}
                      />
                    </AspectRatio>
                  </div>
                </div>
              </section>

              <Features />
              <SelfHost />
              <Footer />
            </div>
          </LayoutContent>
          </div>
        </>
      }
    />
  );
}
