import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimation, useInView } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import TestimonialOrbit from '../components/home/TestimonialOrbit';
import HeroSection from '../components/home/HeroSection';
import ContactSection from '../components/home/ContactSection';
import FeaturesSection from '../components/home/FeaturesSection';
import AboutSection from '../components/home/AboutSection';
import HomeNavbar, { type HomeNavLink } from '../components/home/HomeNavbar';
import SparklesBackground from '../components/home/SparklesBackground';
import Footer from '../components/common/Footer';
import type { ContactFormData } from '../components/ContactModal';

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Voicebox Anonymous',
  description:
    'Secure anonymous feedback platform for employees to voice concerns and suggestions without fear of identification.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '4.8',
    reviewCount: '125',
  },
  creator: {
    '@type': 'Organization',
    name: 'Voicebox Anonymous',
    url: 'http://localhost:5173',
  },
};

const NAV_LINKS: HomeNavLink[] = [
  { name: 'Features', href: '#features' },
  { name: 'About', href: '#about' },
  { name: 'Pricing', href: '/pricing' },
];

const FULL_HERO_TEXT = 'Revolutionize Employee Feedback with Total Anonymity';

export default function Home() {
  const [searchParams] = useSearchParams();
  const controls = useAnimation();
  const heroRef = useRef<HTMLElement>(null);
  const isInView = useInView(heroRef, { once: true, amount: 0.3 });

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [contactStatus, setContactStatus] = useState('');

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    const element = document.getElementById(sectionId);
    if (element) {
      window.scrollTo({ top: element.offsetTop - 80, behavior: 'smooth' });
      if (isMenuOpen) setIsMenuOpen(false);
    }
  };

  const toggleMenu = () => setIsMenuOpen((prev) => !prev);
  const openContactModal = () => setIsContactModalOpen(true);
  const closeContactModal = () => {
    setIsContactModalOpen(false);
    setContactStatus('');
  };

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.substring(1);
      if (!hash) return;

      setTimeout(() => {
        const element = document.getElementById(hash);
        if (element) {
          const elementPosition = element.getBoundingClientRect().top;
          window.scrollTo({
            top: elementPosition + window.pageYOffset - 80,
            behavior: 'smooth',
          });
        }
      }, 100);
    };

    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (isInView) controls.start('visible');
  }, [controls, isInView]);

  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      setTypedText(FULL_HERO_TEXT.slice(0, i + 1));
      i++;
      if (i > FULL_HERO_TEXT.length) clearInterval(interval);
    }, 30);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (searchParams.get('showContact') === 'true') {
      setIsContactModalOpen(true);
      const newSearchParams = new URLSearchParams(searchParams);
      newSearchParams.delete('showContact');
      window.history.replaceState({}, '', `${window.location.pathname}?${newSearchParams.toString()}`);
    }
  }, [searchParams]);

  useEffect(() => {
    document.body.style.overflow = isMenuOpen || isContactModalOpen ? 'hidden' : 'unset';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen, isContactModalOpen]);

  const handleContactFormSubmit = async (formData: ContactFormData) => {
    setContactStatus('Sending...');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = (await response.json()) as { message?: string };

      if (response.ok) {
        setContactStatus('Message sent successfully!');
        setTimeout(() => closeContactModal(), 2000);
      } else if (response.status === 429) {
        setContactStatus('Too many messages sent. Please try again after 15 minutes.');
      } else {
        setContactStatus(result.message || 'Failed to send message. Please try again.');
      }
    } catch (error: unknown) {
      console.error('Contact form submission error:', error);
      setContactStatus('An error occurred. Please try again later.');
    }
  };

  return (
    <div
      className="relative overflow-x-hidden min-h-screen text-white flex flex-col"
      style={{
        background: 'linear-gradient(to bottom, #040b1d, #0a1224)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
      itemScope
      itemType="https://schema.org/WebApplication"
    >
      <script type="application/ld+json">{JSON.stringify(STRUCTURED_DATA)}</script>
      <meta name="application-name" content="Voicebox Anonymous" />
      <meta name="apple-mobile-web-app-title" content="Voicebox" />
      <meta name="theme-color" content="#0B1122" />

      <SparklesBackground />

      <HomeNavbar
        navLinks={NAV_LINKS}
        isMenuOpen={isMenuOpen}
        toggleMenu={toggleMenu}
        scrollToSection={scrollToSection}
        openContactModal={openContactModal}
      />

      <HeroSection ref={heroRef} controls={controls} typedText={typedText} />
      <FeaturesSection />

      {/* Testimonials Section */}
      <section className="px-6 md:px-16 lg:px-24 pt-8 pb-0 relative z-20">
        <div className="max-w-7xl mx-auto">
          <motion.h2
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="text-3xl md:text-4xl font-bold mb-2 md:mb-4 text-center text-white"
          >
            What Our Users Say
          </motion.h2>
          <div className="relative h-[600px] md:h-[700px] lg:h-[800px] -mb-12">
            <TestimonialOrbit />
          </div>
        </div>
      </section>

      <AboutSection />

      <ContactSection
        isContactModalOpen={isContactModalOpen}
        openContactModal={openContactModal}
        closeContactModal={closeContactModal}
        handleContactFormSubmit={handleContactFormSubmit}
        contactStatus={contactStatus}
      />

      <Footer />
    </div>
  );
}
