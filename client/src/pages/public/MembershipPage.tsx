import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export const MembershipPage: React.FC = () => (
  <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
      Membership &amp; Pricing
    </span>
    <h1 className="mt-2 font-serif text-4xl font-bold text-[#17251D]">
      Simple, student-friendly memberships
    </h1>
    <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
      {[
        { title: 'Day Pass', price: '₹199', items: ['Full-day access', 'High-speed Wi-Fi', 'Power at every seat'] },
        { title: 'Focus Monthly', price: '₹1,799', items: ['Unlimited monthly access', 'Quiet zone priority', 'Locker included'] },
        { title: 'Creator Pro', price: '₹2,999', items: ['Extended 24/7 access', 'Dedicated desk', '12 hrs pod booking'] },
      ].map((tier) => (
        <Card key={tier.title}>
          <h3 className="font-serif text-2xl font-bold text-[#17251D]">{tier.title}</h3>
          <p className="mt-2 text-3xl font-bold text-[#26382B]">{tier.price}</p>
          <ul className="mt-5 space-y-2 text-sm text-stone-600">
            {tier.items.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#26382B]" /> {item}
              </li>
            ))}
          </ul>
          <Link to="/register" className="mt-6 block">
            <Button className="w-full">Get Started</Button>
          </Link>
        </Card>
      ))}
    </div>
  </div>
);
