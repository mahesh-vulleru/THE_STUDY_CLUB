import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Coffee,
  Cpu,
  GraduationCap,
  Shield,
  UserCheck,
  Wifi,
  Zap,
  ShieldCheck,
  Clock,
  Calendar,
  ChevronDown,
  Users,
  Check,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const workspaceCategories = [
  {
    title: 'Quiet Reading Library',
    desc: 'Sound-insulated individual study carrels with ergonomic seating and warm task lighting.',
    tag: 'Deep Focus',
    icon: BookOpen,
  },
  {
    title: 'Student Coworking',
    desc: 'Flexible shared tables designed for freelancers, degree students, and daily study routines.',
    tag: 'Collaborative',
    icon: Users,
  },
  {
    title: 'Innovation & Project Pods',
    desc: 'Whiteboard-equipped team rooms for engineering capstones, hackathons, and startup builds.',
    tag: 'Team Space',
    icon: Cpu,
  },
  {
    title: 'Study Café Lounge',
    desc: 'Artisanal coffee, herbal teas, and light snacks in a calm acoustic environment.',
    tag: 'Refreshments',
    icon: Coffee,
  },
];

const membershipPlans = [
  {
    name: 'Day Pass',
    price: '₹199',
    period: '/day',
    desc: 'Ideal for exam revision days or trying out the space.',
    features: ['Full-day reading room access', 'High-speed Wi-Fi', 'Power outlet at every seat', '1 complimentary café beverage'],
    popular: false,
  },
  {
    name: 'Focus Monthly',
    price: '₹1,799',
    period: '/month',
    desc: 'Our signature plan for competitive exam & engineering students.',
    features: ['Unlimited 7 AM – 10 PM access', 'Reserved quiet zone priority', '4 hrs/month innovation pod', 'Locker & printing credits'],
    popular: true,
  },
  {
    name: 'Creator Pro',
    price: '₹2,999',
    period: '/month',
    desc: 'Built for freelancers, thesis researchers, and project teams.',
    features: ['24/7 extended access', 'Dedicated desk option', '12 hrs/month meeting pods', 'Priority workshop & event invites'],
    popular: false,
  },
];

const dashboardOptions = [
  {
    title: 'Admin Dashboard',
    desc: 'System administration, roles, memberships, and platform analytics.',
    to: '/dashboard/admin',
    icon: Shield,
  },
  {
    title: 'Student Dashboard',
    desc: 'Manage bookings, active memberships, and upcoming study sessions.',
    to: '/dashboard/student',
    icon: GraduationCap,
  },
  {
    title: 'Staff Dashboard',
    desc: 'Handle daily check-ins, arrivals, and floor support operations.',
    to: '/dashboard/staff',
    icon: UserCheck,
  },
  {
    title: 'Manager Dashboard',
    desc: 'Oversee facility occupancy, schedules, events, and staff rosters.',
    to: '/dashboard/manager',
    icon: Briefcase,
  },
  {
    title: 'Café Dashboard',
    desc: 'Monitor café overview, sales trends, categories, and menu items.',
    to: '/dashboard/cafe',
    icon: Coffee,
  },
];

const faqs = [
  {
    q: 'Who can join THE STUDY CLUB?',
    a: 'Engineering students, degree students, competitive exam aspirants, freelancers, and student project teams are all welcome.',
  },
  {
    q: 'Do I need a monthly membership to visit?',
    a: 'No! You can start with a flexible Day Pass or book a weekly pass before committing to a monthly plan.',
  },
  {
    q: 'Are power outlets and high-speed Wi-Fi available at every desk?',
    a: 'Yes, every seat in our reading library and coworking zones includes dedicated power sockets and dual-band fiber Wi-Fi.',
  },
];

export const HomePage: React.FC = () => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#17251D] text-[#F5F0E6]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1800&q=80')",
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
          <div className="max-w-3xl">
            <Badge variant="gold" className="mb-6">
              Reading Library &bull; Coworking &bull; Innovation Hub
            </Badge>
            <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              Your Space. Your Focus. <span className="text-[#B89550] italic">Your Future.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-stone-200 sm:text-lg">
              A calm, thoughtfully designed student workspace combining an affordable reading
              library, modern coworking desks, project pods, and an artisanal study café.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link to="/register">
                <Button variant="secondary" size="lg">
                  Become a Member <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/spaces">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  Explore Spaces
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* About Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
              About THE STUDY CLUB
            </span>
            <h2 className="mt-3 font-serif text-3xl font-bold text-[#17251D] sm:text-4xl">
              Designed for deep work, built for student ambition.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-stone-600">
              Studying from noisy hostels or crowded cafés slows down your best work. THE STUDY
              CLUB brings together library-grade silence, ergonomic comfort, and collaborative
              innovation rooms under one roof—at student-friendly pricing.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <Clock className="h-5 w-5 text-[#26382B]" />
                <p className="mt-2 text-sm font-semibold text-[#17251D]">Extended Hours</p>
                <p className="text-xs text-stone-500">Open 7:00 AM – 10:00 PM daily</p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <ShieldCheck className="h-5 w-5 text-[#26382B]" />
                <p className="mt-2 text-sm font-semibold text-[#17251D]">Safe &amp; Quiet</p>
                <p className="text-xs text-stone-500">Acoustic zones &amp; CCTV security</p>
              </div>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-stone-200 shadow-md">
            <img
              src="https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80"
              alt="THE STUDY CLUB workspace interior"
              className="h-80 w-full object-cover sm:h-96"
            />
          </div>
        </div>
      </section>

      {/* Workspace Categories */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
              Our Spaces
            </span>
            <h2 className="mt-2 font-serif text-3xl font-bold text-[#17251D] sm:text-4xl">
              Four zones tailored to how you work best
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {workspaceCategories.map((space) => {
              const Icon = space.icon;
              return (
                <Card key={space.title} hover className="bg-[#F5F0E6]/40">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#26382B] text-[#B89550]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant="gold" className="mt-4">
                    {space.tag}
                  </Badge>
                  <h3 className="mt-3 font-serif text-xl font-bold text-[#17251D]">
                    {space.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{space.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Facilities */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#26382B] p-8 text-[#F5F0E6] sm:p-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="flex items-start gap-3">
              <Wifi className="mt-1 h-5 w-5 shrink-0 text-[#B89550]" />
              <div>
                <h4 className="font-semibold">Gigabit Fiber Wi-Fi</h4>
                <p className="mt-1 text-xs text-stone-300">Redundant dual-ISP connectivity</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Zap className="mt-1 h-5 w-5 shrink-0 text-[#B89550]" />
              <div>
                <h4 className="font-semibold">Power &amp; Backup</h4>
                <p className="mt-1 text-xs text-stone-300">Dedicated sockets &amp; UPS backup</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Coffee className="mt-1 h-5 w-5 shrink-0 text-[#B89550]" />
              <div>
                <h4 className="font-semibold">Study Café</h4>
                <p className="mt-1 text-xs text-stone-300">Fresh brews &amp; healthy snacks</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="mt-1 h-5 w-5 shrink-0 text-[#B89550]" />
              <div>
                <h4 className="font-semibold">Weekly Workshops</h4>
                <p className="mt-1 text-xs text-stone-300">Career &amp; tech community sessions</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Membership Plans */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
            Transparent Pricing
          </span>
          <h2 className="mt-2 font-serif text-3xl font-bold text-[#17251D] sm:text-4xl">
            Flexible plans for every student journey
          </h2>
          <p className="mt-2 text-xs text-stone-500">
            Sample membership tiers shown below. Finalized plans are managed in the platform.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {membershipPlans.map((plan) => (
            <Card
              key={plan.name}
              className={
                plan.popular
                  ? 'border-2 border-[#B89550] bg-white shadow-md'
                  : 'bg-white'
              }
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-bold text-[#17251D]">{plan.name}</h3>
                {plan.popular && <Badge variant="gold">Most Popular</Badge>}
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-[#26382B]">{plan.price}</span>
                <span className="text-sm text-stone-500">{plan.period}</span>
              </div>
              <p className="mt-2 text-sm text-stone-600">{plan.desc}</p>
              <ul className="mt-6 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-stone-700">
                    <Check className="h-4 w-4 shrink-0 text-[#26382B]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link to="/register" className="mt-7 block">
                <Button variant={plan.popular ? 'primary' : 'outline'} className="w-full">
                  Choose {plan.name}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </section>

      {/* Dashboards Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
            Platform Portals
          </span>
          <h2 className="mt-2 font-serif text-3xl font-bold text-[#17251D] sm:text-4xl">
            Access your dashboard
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Role-based workspaces for every member of THE STUDY CLUB.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {dashboardOptions.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className="group block">
                <Card hover className="flex h-full flex-col justify-between bg-white">
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#26382B] text-[#B89550]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-serif text-lg font-bold text-[#17251D] group-hover:text-[#26382B]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{item.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#26382B]">
                    Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center font-serif text-3xl font-bold text-[#17251D]">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-3">
            {faqs.map((item, idx) => (
              <div key={item.q} className="rounded-xl border border-stone-200 bg-[#F5F0E6]/30">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#17251D]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-stone-200/70 px-5 py-3 text-sm text-stone-600">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#17251D] px-6 py-14 text-center text-[#F5F0E6] sm:px-12">
          <h2 className="font-serif text-3xl font-bold sm:text-4xl">
            Ready to experience focused learning?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-stone-300">
            Create your student account today or visit our campus lounge for a guided tour.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-4">
            <Link to="/register">
              <Button variant="secondary" size="lg">
                Create Student Account
              </Button>
            </Link>
            <Link to="/contact">
              <Button
                variant="outline"
                size="lg"
                className="border-white/30 text-white hover:bg-white/10"
              >
                Schedule a Visit
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
