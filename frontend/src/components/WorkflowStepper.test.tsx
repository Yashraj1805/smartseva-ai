import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import { WorkflowStepper } from './WorkflowStepper';
import { SlaChip } from './Badges';

describe('WorkflowStepper', () => {
  it('marks the current stage as the active step and shows all four steps in Hindi', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <WorkflowStepper stage="REVIEW" status="PENDING" />
      </I18nextProvider>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    const active = screen.getByText('समीक्षा').closest('li');
    expect(active).toHaveAttribute('aria-current', 'step');
  });

  it('has no active step once the application is decided', () => {
    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <WorkflowStepper stage="FINAL_DECISION" status="APPROVED" />
      </I18nextProvider>,
    );
    expect(container.querySelector('[aria-current="step"]')).toBeNull();
  });
});

describe('SlaChip', () => {
  it('says how far past the target an overdue file is', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <SlaChip daysPending={18} slaDaysLeft={-3} />
      </I18nextProvider>,
    );
    expect(screen.getByText(/18 दिन से लंबित/)).toBeInTheDocument();
    expect(screen.getByText(/सीमा से 3 दिन ऊपर/)).toBeInTheDocument();
  });
});
