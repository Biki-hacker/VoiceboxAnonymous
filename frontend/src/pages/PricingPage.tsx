import React from 'react';
import { motion } from 'framer-motion';
import { RocketLaunchIcon } from '@heroicons/react/24/outline';
import Footer from '../components/common/Footer';
import PricingHeader from '../components/pricing/PricingHeader';
import PricingCard from '../components/pricing/PricingCard';
import { PRICING_PLANS } from '../data/pricingPlans';

const PricingPage: React.FC = () => (
  <div className="relative overflow-x-hidden min-h-screen text-white flex flex-col bg-[#040b1d]">
    <PricingHeader />

    <div className="pt-16">
      <div className="fixed inset-0 opacity-5 pointer-events-none" style={{ zIndex: 1 }}>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPgo8cmVjdCB3aWR0aD0iNSIgaGVpZ2h0PSI1IiBmaWxsPSIjZmZmIj48L3JlY3Q+CjxwYXRoIGQ9Ik0wIDVMNSAwWk02IDRMNCA2Wk0tMSAxTDEgLTFaIiBzdHJva2U9IiMxMTEiIHN0cm9rZS13aWR0aD0iMSI+PC9wYXRoPgo8L3N2Zz4=')]" />
      </div>

      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 1 }}>
        <div className="absolute -right-64 -top-64 w-[600px] h-[600px] rounded-full bg-gradient-to-br from-blue-500/5 to-blue-700/5 blur-3xl" />
        <div className="absolute -left-64 -bottom-64 w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-blue-400/5 to-indigo-500/5 blur-3xl" />
      </div>

      {/* Hero Section */}
      <section className="relative flex flex-col justify-center px-6 md:px-16 lg:px-24 pt-24 pb-20 md:pt-32 z-[2]">
        <div className="container mx-auto relative z-10">
          <motion.div
            className="max-w-4xl mx-auto text-center"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <motion.div
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-blue-600 to-blue-500 mb-6 mx-auto shadow-lg"
              whileHover={{ scale: 1.05, rotate: 5, transition: { duration: 0.1 } }}
              whileTap={{ scale: 0.95 }}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, x: 0 }}
              transition={{ delay: 0, type: 'spring', stiffness: 300, damping: 20 }}
            >
              <RocketLaunchIcon className="h-10 w-10 text-white" style={{ marginLeft: '1px' }} />
            </motion.div>

            <motion.h1
              className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-8 text-white"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
            >
              <span className="block bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-blue-300">
                Flexible Plans for Every Organization
              </span>
            </motion.h1>

            <motion.p
              className="text-gray-300 text-lg sm:text-xl max-w-2xl mx-auto mb-12 leading-relaxed mt-2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
            >
              Choose the perfect plan that fits your organization's needs. Scale up as your team grows.
            </motion.p>
          </motion.div>
        </div>

        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 -ml-[18px]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className="animate-bounce">
            <svg className="h-8 w-8 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          </div>
        </motion.div>
      </section>

      {/* Pricing Cards */}
      <motion.div
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-32 relative z-10"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
      >
        <div className="grid gap-8 md:grid-cols-3 mt-8">
          {PRICING_PLANS.map((plan, index) => (
            <PricingCard key={plan.name} plan={plan} index={index} />
          ))}
        </div>
      </motion.div>
    </div>

    <Footer />
  </div>
);

export default PricingPage;
