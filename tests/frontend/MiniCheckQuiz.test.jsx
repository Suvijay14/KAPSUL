import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MiniCheckQuiz } from '../../src/kapsul/chat-mvp/MiniCheckQuiz.jsx';

const QUESTIONS = [
  {
    question: 'La balance des paiements enregistre uniquement les transactions commerciales.',
    options: ['Vrai', 'Faux'],
    correctIndex: 1,
    explanation: 'Elle enregistre toutes les transactions internationales.',
  },
  {
    question: 'Le compte courant inclut les exportations.',
    options: ['Vrai', 'Faux'],
    correctIndex: 0,
    explanation: 'Oui, les exportations sont dans le compte courant.',
  },
  {
    question: 'La balance commerciale inclut les services.',
    options: ['Oui', 'Non'],
    correctIndex: 1,
    explanation: 'La balance commerciale ne couvre que les biens.',
  },
];

function clickEnabledOption(matcher) {
  const btn = screen.getAllByRole('button', { name: matcher })
    .find((b) => !b.disabled);
  fireEvent.click(btn);
}

describe('MiniCheckQuiz', () => {
  it('shows immediate feedback and calls onComplete after all answers', async () => {
    const onComplete = vi.fn();
    render(
      <MiniCheckQuiz questions={QUESTIONS} conceptId="c1" onComplete={onComplete} fr />,
    );

    clickEnabledOption(/Faux/i);
    expect(screen.getByText(/Elle enregistre toutes les transactions internationales/i)).toBeTruthy();

    clickEnabledOption(/Vrai/i);
    clickEnabledOption(/Non/i);

    await waitFor(() => {
      expect(screen.getByText('3/3 correct')).toBeTruthy();
    });
    expect(onComplete).toHaveBeenCalledWith({ score: 3, total: 3, conceptId: 'c1' });
  });

  it('locks a question after answering', () => {
    render(<MiniCheckQuiz questions={QUESTIONS.slice(0, 1)} fr />);
    const wrong = screen.getByRole('button', { name: /Vrai/i });
    fireEvent.click(wrong);
    fireEvent.click(wrong);
    expect(screen.getByText(/Bonne réponse/i)).toBeTruthy();
  });
});
