import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ThemeToggle from '../src/components/common/ThemeToggle';

describe('VoiceBox frontend baseline smoke tests', () => {
  it('renders ThemeToggle with accessible aria-label and triggers toggleTheme', () => {
    const toggleTheme = vi.fn();
    render(<ThemeToggle theme="light" toggleTheme={toggleTheme} />);

    const button = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(button).toBeTruthy();

    fireEvent.click(button);
    expect(toggleTheme).toHaveBeenCalledTimes(1);
  });

  it('updates aria-label when theme is dark', () => {
    render(<ThemeToggle theme="dark" toggleTheme={() => {}} />);
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeTruthy();
  });
});
