export interface PricingPlan {
  name: string;
  price: string;
  period: string;
  features: string[];
  buttonText: string;
  popular: boolean;
  highlight: string;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    name: 'Free Plan',
    price: '₹0',
    period: '/month',
    features: [
      'Up to 2 organizations',
      'Up to 1 Admin per organization',
      'Up to 25 employees per organization',
      'Up to 250 posts & 500 comments per month',
      'Media upload limit: 10 MB per file',
      'Upto 50 polls per month',
    ],
    buttonText: 'Get Started',
    popular: false,
    highlight: '',
  },
  {
    name: 'Pro Plan',
    price: '₹599',
    period: '/month',
    features: [
      'Up to 5 organizations',
      'Up to 5 admins per organization',
      'Up to 100 employees per organization',
      'Up to 600 posts & 1200 comments per organization per month',
      'Media upload limit: 20MB per file',
      'Upto 150 polls per month',
    ],
    buttonText: 'Start Free Trial',
    popular: true,
    highlight: 'Most Popular',
  },
  {
    name: 'Enterprise Plan',
    price: '₹2,499',
    period: '/month',
    features: [
      'Up to 10 organizations',
      'Up to 10 admins per organization',
      'Unlimited posts and comments',
      'Up to 500 employees per organization',
      'Media upload limit: 50 MB per file',
      'Upto 300 polls per month',
      'Priority support by email',
    ],
    buttonText: 'Contact Sales',
    popular: false,
    highlight: 'Best for Teams',
  },
];
