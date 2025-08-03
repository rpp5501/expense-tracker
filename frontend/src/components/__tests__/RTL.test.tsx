import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

// Simple test components
const SimpleButton = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick}>{children}</button>
);

const CounterComponent = () => {
  const [count, setCount] = React.useState(0);
  
  return (
    <div>
      <span data-testid="count">Count: {count}</span>
      <button onClick={() => setCount(c => c + 1)}>Increment</button>
      <button onClick={() => setCount(0)}>Reset</button>
    </div>
  );
};

const FormComponent = () => {
  const [name, setName] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };
  
  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="name">Name:</label>
      <input
        id="name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Enter your name"
      />
      <button type="submit">Submit</button>
      {submitted && <p data-testid="success">Form submitted with name: {name}</p>}
    </form>
  );
};

describe('React Testing Library Setup', () => {
  describe('Basic Rendering', () => {
    it('should render a simple component', () => {
      const handleClick = jest.fn();
      render(<SimpleButton onClick={handleClick}>Click me</SimpleButton>);
      
      expect(screen.getByText('Click me')).toBeInTheDocument();
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('should handle click events', () => {
      const handleClick = jest.fn();
      render(<SimpleButton onClick={handleClick}>Click me</SimpleButton>);
      
      fireEvent.click(screen.getByText('Click me'));
      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('State Management', () => {
    it('should handle state updates', () => {
      render(<CounterComponent />);
      
      expect(screen.getByTestId('count')).toHaveTextContent('Count: 0');
      
      fireEvent.click(screen.getByText('Increment'));
      expect(screen.getByTestId('count')).toHaveTextContent('Count: 1');
      
      fireEvent.click(screen.getByText('Increment'));
      expect(screen.getByTestId('count')).toHaveTextContent('Count: 2');
      
      fireEvent.click(screen.getByText('Reset'));
      expect(screen.getByTestId('count')).toHaveTextContent('Count: 0');
    });
  });

  describe('Form Handling', () => {
    it('should handle form inputs and submission', () => {
      render(<FormComponent />);
      
      const input = screen.getByLabelText('Name:');
      const submitButton = screen.getByText('Submit');
      
      fireEvent.change(input, { target: { value: 'John Doe' } });
      expect(input).toHaveValue('John Doe');
      
      fireEvent.click(submitButton);
      expect(screen.getByTestId('success')).toHaveTextContent('Form submitted with name: John Doe');
    });

    it('should handle form submission with preventDefault', () => {
      render(<FormComponent />);
      
      const input = screen.getByLabelText('Name:');
      const submitButton = screen.getByText('Submit');
      
      fireEvent.change(input, { target: { value: 'Test User' } });
      fireEvent.click(submitButton);
      
      expect(screen.getByTestId('success')).toHaveTextContent('Form submitted with name: Test User');
    });
  });

  describe('Query Methods', () => {
    it('should work with different query methods', () => {
      render(<CounterComponent />);
      
      // getBy - throws error if not found
      expect(screen.getByText('Count: 0')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Increment' })).toBeInTheDocument();
      
      // queryBy - returns null if not found
      expect(screen.queryByText('Not found')).toBeNull();
      
      // getAllBy - gets multiple elements
      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(2);
    });
  });
});