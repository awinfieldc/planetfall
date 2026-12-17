import { describe, expect, it } from 'vitest';
import { FrameBudget } from '../../src/core/FrameBudget';

describe('FrameBudget', () => {
  it('keeps full quality at 60 fps', () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 600; i++) budget.sample(1000 / 60);
    expect(budget.scale).toBe(1);
  });
  it('reduces quality under sustained overload and stops at the floor', () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 30; i++) budget.sample(30);
    expect(budget.scale).toBe(0.85);
    for (let i = 0; i < 60; i++) budget.sample(30);
    expect(budget.scale).toBe(0.7);
  });
  it('recovers gradually rather than oscillating', () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 60; i++) budget.sample(30);
    for (let i = 0; i < 100; i++) budget.sample(16);
    expect(budget.scale).toBe(0.7);
    for (let i = 0; i < 120; i++) budget.sample(16);
    expect(budget.scale).toBe(0.85);
    for (let i = 0; i < 220; i++) budget.sample(16);
    expect(budget.scale).toBe(1);
  });
  it('ignores a suspended tab and invalid intervals', () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 29; i++) budget.sample(30);
    budget.sample(5000);
    budget.sample(NaN);
    budget.sample(30);
    expect(budget.scale).toBe(1);
  });
  it('resets quality when the player changes settings', () => {
    const budget = new FrameBudget();
    for (let i = 0; i < 60; i++) budget.sample(30);
    budget.reset(true);
    expect(budget.scale).toBe(1);
  });
});
