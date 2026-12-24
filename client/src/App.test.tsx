import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App';

describe('THE STUDY CLUB – Client App', () => {
  it('renders the hero tagline on HomePage', () => {
    render(<App />);
    expect(screen.getAllByText(/Your Space\. Your Focus\./i).length).toBeGreaterThan(0);
  });
});
