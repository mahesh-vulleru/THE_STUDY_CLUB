import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-stone-200 bg-[#17251D] text-[#F5F0E6]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#26382B] text-[#B89550]">
                <BookOpen className="h-5 w-5" />
              </div>
              <span className="font-serif text-2xl font-bold tracking-wide">THE STUDY CLUB</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-stone-300">
              Your Space. Your Focus. Your Future. A calm, thoughtfully designed workspace
              combining quiet reading rooms, coworking desks, innovation pods, and a study café.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#B89550]">
              Explore
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-stone-300">
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
              <li><Link to="/spaces" className="hover:text-white">Spaces & Facilities</Link></li>
              <li><Link to="/membership" className="hover:text-white">Membership & Pricing</Link></li>
              <li><Link to="/events" className="hover:text-white">Events & Workshops</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-widest text-[#B89550]">
              Support & Legal
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-stone-300">
              <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link to="/login" className="hover:text-white">Member Login</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-stone-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} THE STUDY CLUB. All rights reserved.</p>
          <p>Crafted for focused learning &amp; student innovation.</p>
        </div>
      </div>
    </footer>
  );
};
