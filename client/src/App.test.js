// @ts-nocheck
import { render, screen } from '@testing-library/react';
import App from './App';

// No API is running during tests, so return empty data instead
jest.mock('axios', () => ({
  get: () => Promise.resolve({ data: [] })
}));

test('renders the Fibonacci form', async () => {
  render(<App />);
  expect(await screen.findByText(/enter your index/i)).toBeInTheDocument();
});
