import React, { useState, useEffect, useMemo } from 'react';
import logo from '../../assets/vblogo1.webp';

interface Testimonial {
  id: number;
  name: string;
  role: string;
  message: string;
  avatar: string;
}

interface TestimonialPosition {
  x: number;
  y: number;
  zIndex: number;
  scale: number;
  opacity: number;
  theta: number;
}

const TESTIMONIALS: Testimonial[] = [
  {
    id: 1,
    name: 'Alice',
    role: 'CTO, FintechCo',
    message: 'We migrated off Slack in 3 days with zero pushback from legal.',
    avatar: 'https://randomuser.me/api/portraits/women/1.jpg',
  },
  {
    id: 2,
    name: 'Ben',
    role: 'CISO, HealthSafe',
    message: 'The only chat app our compliance team actually liked.',
    avatar: 'https://randomuser.me/api/portraits/men/1.jpg',
  },
  {
    id: 3,
    name: 'Carol',
    role: 'CEO, SecureComms',
    message: 'Our board meetings are now 100% confidential thanks to VoiceBox.',
    avatar: 'https://randomuser.me/api/portraits/women/2.jpg',
  },
  {
    id: 4,
    name: 'Dave',
    role: 'Head of Legal, TechCorp',
    message: 'Finally, a messaging platform that meets our security requirements.',
    avatar: 'https://randomuser.me/api/portraits/men/2.jpg',
  },
  {
    id: 5,
    name: 'Eve',
    role: 'Security Lead, BankSecure',
    message: 'End-to-end encryption done right. Our security team is impressed.',
    avatar: 'https://randomuser.me/api/portraits/women/3.jpg',
  },
  {
    id: 6,
    name: 'Frank',
    role: 'VP Engineering, DataGuard',
    message: 'VoiceBox made secure collaboration effortless for our remote teams.',
    avatar: 'https://randomuser.me/api/portraits/men/3.jpg',
  },
];

const RADIUS = 230;
const AUTO_ROTATE_SPEED = 0.01;

const getTestimonialPosition = (index: number, currentAngle: number): TestimonialPosition => {
  const total = TESTIMONIALS.length;
  const itemAngle = (Math.PI * 2 * index) / total + (currentAngle * Math.PI) / 180;
  const x = Math.cos(itemAngle) * RADIUS;
  const y = Math.sin(itemAngle) * RADIUS;
  const zIndex = Math.round(Math.cos(itemAngle) * 10) + 10;

  return {
    x,
    y,
    zIndex,
    scale: 1,
    opacity: 0.8,
    theta: itemAngle * (180 / Math.PI),
  };
};

const TestimonialOrbit: React.FC = () => {
  const [angle, setAngle] = useState<number>(0);

  const activeIndex = useMemo(() => {
    const total = TESTIMONIALS.length;
    const normalizedAngle = ((angle % 360) + 360) % 360;
    return Math.round((normalizedAngle / 360) * total) % total;
  }, [angle]);

  useEffect(() => {
    let animationFrameId: number;
    let lastTime = Date.now();

    const rotate = (): void => {
      const now = Date.now();
      const deltaTime = now - lastTime;
      lastTime = now;

      setAngle((prevAngle) => prevAngle + AUTO_ROTATE_SPEED * deltaTime);
      animationFrameId = requestAnimationFrame(rotate);
    };

    animationFrameId = requestAnimationFrame(rotate);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  return (
    <div className="relative w-full h-full" style={{ height: '100%' }}>
      {/* Central Logo */}
      <div
        className="absolute z-20 w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center transition-all duration-500 hover:scale-110 hover:shadow-[0_0_25px_rgba(34,211,238,0.5)]"
        style={{
          transform: 'translate(-50%, -50%)',
          top: '50%',
          left: '50%',
          position: 'absolute',
          transition: 'all 0.3s ease-in-out',
        }}
      >
        <img
          src={logo}
          alt="App Logo"
          className="w-12 h-12 transition-transform duration-500 hover:rotate-180"
        />
      </div>

      {/* Orbiting Testimonials */}
      <div className="absolute inset-0 w-full h-full">
        {TESTIMONIALS.map((testimonial, index) => {
          const pos = getTestimonialPosition(index, angle);

          return (
            <div
              key={testimonial.id}
              className="absolute transition-all duration-500 ease-out"
              style={{
                transform: `
                  translate(-50%, -50%)
                  translate(${pos.x}px, ${pos.y}px)
                  scale(${pos.scale})
                  translateY(${Math.sin((pos.theta * Math.PI) / 180) * 10}px)
                `,
                zIndex: pos.zIndex,
                opacity: pos.opacity,
                left: '50%',
                top: '50%',
              }}
            >
              <div
                className="relative backdrop-blur-lg bg-white/5 border border-cyan-300/10 rounded-xl p-4 w-[280px] text-sm transition-all duration-300 transform hover:scale-[1.05] hover:rotate-[1.5deg] hover:shadow-[0_0_25px_rgba(34,211,238,0.4)] hover:border-cyan-300/30"
                style={{
                  transition: 'all 0.3s ease-in-out',
                  boxShadow:
                    activeIndex === index
                      ? '0 0 20px rgba(255,255,255,0.1)'
                      : '0 4px 20px rgba(0,0,0,0.2)',
                }}
              >
                <p className="mb-2 italic text-gray-200">"{testimonial.message}"</p>
                <div className="flex items-center space-x-3 mt-3">
                  <img
                    src={testimonial.avatar}
                    alt={testimonial.name}
                    className="w-8 h-8 rounded-full ring-1 ring-gray-600"
                  />
                  <div>
                    <p className="text-xs font-semibold text-white">{testimonial.name}</p>
                    <p className="text-[10px] text-gray-400">{testimonial.role}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TestimonialOrbit;
