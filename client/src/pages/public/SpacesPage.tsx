import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';

const spaces = [
  { name: 'Silent Reading Hall', category: 'Reading Library', capacity: '60 Seats', floor: '1st Floor' },
  { name: 'Open Coworking Commons', category: 'Coworking', capacity: '45 Desks', floor: 'Ground Floor' },
  { name: 'Innovation & Capstone Pod A', category: 'Innovation Lab', capacity: '8 People', floor: '2nd Floor' },
  { name: 'The Brew & Study Café', category: 'Study Café', capacity: '24 Seats', floor: 'Ground Floor' },
];

export const SpacesPage: React.FC = () => (
  <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
      Spaces &amp; Facilities
    </span>
    <h1 className="mt-2 font-serif text-4xl font-bold text-[#17251D]">
      Workspaces built for every mode of study
    </h1>
    <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
      {spaces.map((s) => (
        <Card key={s.name} hover>
          <div className="flex items-center justify-between">
            <Badge variant="forest">{s.category}</Badge>
            <span className="text-xs text-stone-500">{s.floor}</span>
          </div>
          <h3 className="mt-4 font-serif text-2xl font-bold text-[#17251D]">{s.name}</h3>
          <p className="mt-1 text-sm text-stone-600">Capacity: {s.capacity}</p>
          <Link to="/register" className="mt-5 inline-block">
            <Button size="sm" variant="outline">Reserve a Seat</Button>
          </Link>
        </Card>
      ))}
    </div>
  </div>
);
