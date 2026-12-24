import React from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';

const upcomingEvents = [
  { title: 'Full-Stack Architecture & Career Roadmap', date: 'Saturday, 5:00 PM', category: 'Workshop' },
  { title: 'GATE & Competitive Exam Strategy Circle', date: 'Sunday, 10:30 AM', category: 'Study Group' },
  { title: 'Student Startup & Capstone Demo Evening', date: 'Next Friday, 6:00 PM', category: 'Community' },
];

export const EventsPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
      Events &amp; Workshops
    </span>
    <h1 className="mt-2 font-serif text-4xl font-bold text-[#17251D]">
      Learn, build, and grow with peers
    </h1>
    <div className="mt-10 space-y-4">
      {upcomingEvents.map((ev) => (
        <Card key={ev.title} hover className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Badge variant="gold">{ev.category}</Badge>
            <h3 className="mt-2 font-serif text-xl font-bold text-[#17251D]">{ev.title}</h3>
            <p className="text-sm text-stone-500">{ev.date}</p>
          </div>
          <Badge variant="forest">Open to Members</Badge>
        </Card>
      ))}
    </div>
  </div>
);
