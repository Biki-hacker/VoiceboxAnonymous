import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import AnimatedText from './AnimatedText';
import vblogo from '../../assets/vblogo1.webp';

export interface HomeNavLink {
  name: string;
  href: string;
}

export interface HomeNavbarProps {
  navLinks: HomeNavLink[];
  isMenuOpen: boolean;
  toggleMenu: () => void;
  scrollToSection: (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => void;
  openContactModal: () => void;
}

const MenuButton: React.FC<{ isOpen: boolean; toggle: () => void }> = ({ isOpen, toggle }) => (
  <motion.button
    type="button"
    onClick={toggle}
    className="flex flex-col justify-center items-center z-50"
    whileHover={{ scale: 1.1 }}
    whileTap={{ scale: 0.95 }}
    aria-label="Toggle menu"
    aria-expanded={isOpen}
  >
    <motion.div
      animate={isOpen ? { rotate: 45, y: 8 } : { rotate: 0, y: 0 }}
      className="w-8 h-0.5 bg-white mb-2"
      transition={{ duration: 0.3 }}
    />
    <motion.div
      animate={isOpen ? { opacity: 0 } : { opacity: 1 }}
      className="w-8 h-0.5 bg-white mb-2"
      transition={{ duration: 0.3 }}
    />
    <motion.div
      animate={isOpen ? { rotate: -45, y: -8 } : { rotate: 0, y: 0 }}
      className="w-8 h-0.5 bg-white"
      transition={{ duration: 0.3 }}
    />
  </motion.button>
);

const HomeNavbar: React.FC<HomeNavbarProps> = ({
  navLinks,
  isMenuOpen,
  toggleMenu,
  scrollToSection,
  openContactModal,
}) => (
  <>
    <nav className="flex justify-between items-center px-6 md:px-12 py-6 z-30 relative">
      <Link to="/" className="flex items-center group" onClick={() => isMenuOpen && toggleMenu()}>
        <div className="text-xl font-extrabold tracking-widest flex items-center relative">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            className="mr-3"
          >
            <img src={vblogo} alt="VoiceBox Logo" width="32" height="32" />
          </motion.div>
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-blue-500 relative">
            Voicebox Anonymous
            <div className="absolute bottom-0 left-0 w-0 h-px bg-blue-400 group-hover:w-full transition-all duration-300" />
          </span>
        </div>
      </Link>

      {/* Desktop Navigation */}
      <div className="hidden md:flex items-center space-x-8">
        {navLinks.map((link) => (
          <a
            key={link.name}
            href={link.href}
            onClick={(e) => link.href.startsWith('#') && scrollToSection(e, link.href.substring(1))}
            className="text-gray-300 hover:text-blue-400 transition-colors duration-200 font-medium cursor-pointer"
          >
            <AnimatedText text={link.name} size="sm" />
          </a>
        ))}
        <button
          type="button"
          onClick={openContactModal}
          className="text-gray-300 hover:text-blue-400 transition-colors duration-200 font-medium"
        >
          <AnimatedText text="Contact" size="sm" />
        </button>
        <Link
          to="/signin"
          className="bg-gradient-to-r from-blue-600 to-blue-500 px-5 py-2.5 rounded-lg text-white font-medium hover:opacity-90 transition-opacity"
        >
          Sign In
        </Link>
      </div>

      {/* Mobile Menu Button */}
      <div className="md:hidden z-50">
        <MenuButton isOpen={isMenuOpen} toggle={toggleMenu} />
      </div>
    </nav>

    <AnimatePresence>
      {isMenuOpen && (
        <>
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.4, ease: 'easeInOut' }}
            className="fixed top-0 right-0 bottom-0 w-4/5 max-w-sm bg-[#080F1E] z-40 shadow-2xl flex flex-col"
          >
            <div className="flex flex-col h-full p-8 pt-16">
              <div className="mb-10 w-full">
                <Link to="/signin" className="w-full block" onClick={toggleMenu}>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05, boxShadow: '0 0 15px rgba(33, 150, 243, 0.5)' }}
                    whileTap={{ scale: 0.95 }}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-500 px-5 py-3.5 rounded-lg text-white font-medium text-base"
                  >
                    Sign In
                  </motion.button>
                </Link>
              </div>
              <div className="flex flex-col space-y-6">
                {navLinks.map((link) => (
                  <div key={link.name} className="overflow-hidden">
                    <a
                      href={link.href}
                      onClick={(e) => {
                        if (link.href.startsWith('#')) {
                          scrollToSection(e, link.href.substring(1));
                        } else {
                          toggleMenu();
                        }
                      }}
                      className="block text-gray-200 hover:text-blue-400 text-lg"
                    >
                      <AnimatedText text={link.name} size="base" />
                    </a>
                  </div>
                ))}
                <div className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      toggleMenu();
                      openContactModal();
                    }}
                    className="block text-gray-200 hover:text-blue-400 text-lg text-left w-full"
                  >
                    <AnimatedText text="Contact" size="base" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm z-30"
            onClick={toggleMenu}
          />
        </>
      )}
    </AnimatePresence>
  </>
);

export default HomeNavbar;
