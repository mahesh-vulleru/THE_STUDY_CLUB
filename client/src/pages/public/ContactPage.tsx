import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export const ContactPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
        Contact Us
      </span>
      <h1 className="mt-2 font-serif text-4xl font-bold text-[#17251D]">
        Visit or reach out to THE STUDY CLUB
      </h1>
      <Card className="mt-8">
        {submitted ? (
          <div className="py-6 text-center">
            <h3 className="font-serif text-2xl font-bold text-[#26382B]">Message Received</h3>
            <p className="mt-2 text-sm text-stone-600">
              Thank you for reaching out. Our community team will respond shortly.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            <Input label="Full Name" placeholder="Your name" required />
            <Input label="Email Address" type="email" placeholder="you@example.com" required />
            <Input label="Subject" placeholder="Membership inquiry / Campus tour" required />
            <Button type="submit">Send Inquiry</Button>
          </form>
        )}
      </Card>
    </div>
  );
};
