import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bars3Icon, XMarkIcon } from '@heroicons/react/24/outline';
import vblogo from '../../assets/vblogo1.webp';

interface PricingNavItem {
  name: string;
  path?: string;
  href?: string;
  className?: string;
  hoverEffect?: string;
}

const UNDERLINE_LINK_CLASS =
  'text-gray-300 font-semibold relative group hover:text-blue-400 transition-colors duration-200';
const UNDERLINE_HOVER_CLASS =
  'after:absolute after:content-[""] after:w-0 after:h-0.5 after:bg-blue-400 after:bottom-0 after:left-0 group-hover:after:w-full after:transition-all after:duration-300 after:rounded-full';

const DESKTOP_NAV_ITEMS: PricingNavItem[] = [
  { name: 'Home', path: '/', className: UNDERLINE_LINK_CLASS, hoverEffect: UNDERLINE_HOVER_CLASS },
  { name: 'Features', href: '#features', className: UNDERLINE_LINK_CLASS, hoverEffect: UNDERLINE_HOVER_CLASS },
  { name: 'About', href: '#about', className: UNDERLINE_LINK_CLASS, hoverEffect: UNDERLINE_HOVER_CLASS },
  { name: 'Pricing', path: '/pricing', className: 'text-blue-400 font-semibold border-b-2 border-blue-400' },
];

const MOBILE_NAV_ITEMS = [
  { name: 'Home', path: '/' },
  { name: 'Features', path: '/#features' },
  { name: 'About', path: '/#about' },
  { name: 'Pricing', path: '/pricing' },
] as const;

const MenuButton: React.FC<{ isOpen: boolean; toggle: () => void }> = ({ isOpen, toggle }) => (
  <motion.button
    type="button"
    onClick={toggle}
    className="flex flex-col justify-center items-center z-50 md:hidden"
    whileHover={{ scale: 1.1 }}
    whileTap={{ scale: 0.95 }}
    aria-label="Toggle menu"
    aria-expanded={isOpen}
  >
    {isOpen ? <XMarkIcon className="h-8 w-8 text-white" /> : <Bars3Icon className="h-8 w-8 text-white" />}
  </motion.button>
);

const PricingHeader: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navigateToSection = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    e.preventDefault();
    if (isMenuOpen) setIsMenuOpen(false);

    if (location.pathname !== '/') {
      navigate({ pathname: '/', hash: sectionId }, { state: { scrollTo: sectionId } });
      return;
    }

    setTimeout(() => {
      const element = document.getElementById(sectionId);
      if (element) {
        const elementPosition = element.getBoundingClientRect().top;
        window.scrollTo({
          top: elementPosition + window.pageYOffset - 80,
          behavior: 'smooth',
        });
      }
    }, 50);
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    window.scrollTo(0, 0);
  };

  return (
    <header
      className={`fixed w-full z-50 transition-all duration-300 ${
        isScrolled ? 'bg-[#0a1122e6] backdrop-blur-md py-2 shadow-lg' : 'bg-transparent py-4'
      }`}
    >
      <div className="w-full px-6 md:px-8 lg:px-12">
        <div className="flex items-center h-16">
          <Link
            to="/"
            className="flex items-center group mr-auto"
            onClick={() => isMenuOpen && setIsMenuOpen(false)}
          >
            <div className="text-2xl font-extrabold tracking-widest flex items-center relative">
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

          <nav className="hidden md:flex items-center space-x-7">
            {DESKTOP_NAV_ITEMS.map((item) => (
              <Link
                key={item.name}
                to={item.href ? `/#${item.href.substring(1)}` : (item.path ?? '/')}
                onClick={(e) => {
                  if (item.href) {
                    navigateToSection(e, item.href.substring(1));
                  } else if (item.path) {
                    e.preventDefault();
                    navigate(item.path);
                  }
                }}
                className={`${item.className || 'text-gray-300 hover:text-blue-400'} ${item.hoverEffect || ''} inline-block py-1`}
              >
                {item.name}
              </Link>
            ))}
            <div className="flex items-center space-x-2">
              <Link
                to="/signin"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-full transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 bg-transparent border border-blue-500 text-blue-400 hover:bg-blue-500 hover:text-white transition-all duration-300 ease-in-out text-sm font-medium rounded-full shadow-sm hover:shadow-md hover:shadow-blue-500/20"
              >
                Sign Up
              </Link>
            </div>
          </nav>

          <div className="md:hidden">
            <MenuButton isOpen={isMenuOpen} toggle={() => setIsMenuOpen((prev) => !prev)} />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="md:hidden overflow-hidden"
          >
            <div className="px-2 pt-2 pb-3 space-y-1 bg-[#0a1122] border-t border-gray-800">
              {MOBILE_NAV_ITEMS.map((item) => (
                <motion.button
                  key={item.name}
                  type="button"
                  onClick={() => handleNavigate(item.path)}
                  className={`w-full text-left px-3 py-2 rounded-md text-base font-medium ${
                    location.pathname === item.path || (location.pathname === '/' && item.path === '/')
                      ? 'bg-blue-900/30 text-blue-300'
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white'
                  }`}
                  whileHover={{ x: 5 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                >
                  {item.name}
                </motion.button>
              ))}
              <div className="pt-2 border-t border-gray-800 mt-2">
                <Link
                  to="/signin"
                  className="block w-full text-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-base font-medium rounded-md mb-2"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="block w-full text-center px-4 py-2 bg-transparent border border-blue-500 text-blue-400 hover:bg-blue-900/20 text-base font-medium rounded-md"
                >
                  Sign Up
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default PricingHeader;
