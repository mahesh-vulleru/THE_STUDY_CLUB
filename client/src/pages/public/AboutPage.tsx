import React from 'react';
import { Card } from '../../components/ui/Card';

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
      Our Story
    </span>
    <h1 className="mt-2 font-serif text-4xl font-bold text-[#17251D]">
      About THE STUDY CLUB
    </h1>
    <p className="mt-4 text-base leading-relaxed text-stone-600">
      THE STUDY CLUB was founded with a clear mission: to give students, exam aspirants,
      freelancers, and builders a calm, inspiring, and affordable environment where focus comes
      naturally.
    </p>
    <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">Quiet Discipline</h3>
        <p className="mt-2 text-sm text-stone-600">
          Dedicated silent reading zones engineered for uninterrupted exam and research prep.
        </p>
      </Card>
      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">Collaborative Energy</h3>
        <p className="mt-2 text-sm text-stone-600">
          Innovation pods and coworking tables where student teams build real-world projects.
        </p>
      </Card>
      <Card>
        <h3 className="font-serif text-xl font-bold text-[#17251D]">Community &amp; Growth</h3>
        <p className="mt-2 text-sm text-stone-600">
          Peer mentorship, weekend workshops, and career talks that bridge college and industry.
        </p>
      </Card>
    </div>
  </div>
);
