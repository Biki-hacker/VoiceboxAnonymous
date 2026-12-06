import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import type { PricingPlan } from '../../data/pricingPlans';

export interface PricingCardProps {
  plan: PricingPlan;
  index: number;
}

const PricingCard: React.FC<PricingCardProps> = ({ plan, index }) => (
  <motion.div
    className={`relative bg-[#0B1122] bg-opacity-90 backdrop-blur-md rounded-2xl p-8 border border-blue-900/30 transition-all duration-300 flex flex-col ${
      plan.popular ? 'ring-2 ring-blue-500/50 shadow-2xl shadow-blue-500/10' : 'hover:border-blue-500/50'
    }`}
    whileHover={{ y: -5, boxShadow: '0 10px 30px -10px rgba(59, 130, 246, 0.25)' }}
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay: 0.1 * index }}
    layoutId={`pricing-card-${index}`}
  >
    {plan.popular ? (
      <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
        <span className="bg-gradient-to-r from-blue-500 to-blue-600 text-white text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg">
          {plan.highlight}
        </span>
      </div>
    ) : plan.highlight ? (
      <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
        <span className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg flex items-center">
          <UserGroupIcon className="h-3.5 w-3.5 mr-1.5" /> {plan.highlight}
        </span>
      </div>
    ) : null}

    <div className="text-center mb-8">
      <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-blue-300">
        {plan.name}
      </h3>
      <div className="mt-4 flex items-baseline justify-center">
        <span className="text-4xl font-extrabold text-white">{plan.price}</span>
        <span className="ml-1 text-lg font-medium text-gray-400">{plan.period}</span>
      </div>
    </div>

    <ul className="space-y-4 mb-8 flex-1">
      {plan.features.map((feature, i) => (
        <li key={i} className="flex items-start">
          <CheckIcon className="h-5 w-5 text-green-400 mr-2 mt-0.5 flex-shrink-0" />
          <span className="text-gray-300 text-sm leading-relaxed">{feature}</span>
        </li>
      ))}
    </ul>

    <div className="mt-auto">
      <Link
        to={plan.buttonText === 'Contact Sales' ? '/?showContact=true' : '/signup'}
        state={{ fromPricing: true }}
        className={`w-full block text-center py-3 px-6 rounded-lg font-medium transition-all duration-300 ${
          plan.popular
            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg hover:shadow-blue-500/30 hover:scale-[1.02]'
            : 'bg-blue-900/30 text-blue-400 border border-blue-800/50 hover:bg-blue-900/50 hover:border-blue-700/70'
        }`}
      >
        {plan.buttonText}
      </Link>
    </div>
  </motion.div>
);

export default PricingCard;
