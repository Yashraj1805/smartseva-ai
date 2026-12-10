import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import type { ReactElement } from 'react';
import i18n from '../i18n';
import { DocStatusBadge, PriorityBadge, StageBadge, StatusBadge } from './Badges';

function renderWithI18n(node: ReactElement) {
  return render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);
}

describe('Badges (default Hindi UI)', () => {
  it('StatusBadge renders the Hindi label for each application status', () => {
    renderWithI18n(<StatusBadge status="APPROVED" />);
    expect(screen.getByText('स्वीकृत')).toBeInTheDocument();
  });

  it('PriorityBadge renders the Hindi label for a HIGH priority', () => {
    renderWithI18n(<PriorityBadge priority="HIGH" />);
    expect(screen.getByText('उच्च')).toBeInTheDocument();
  });

  it('StageBadge renders the Hindi label for the Document Verification stage', () => {
    renderWithI18n(<StageBadge stage="DOCUMENT_VERIFICATION" />);
    expect(screen.getByText('दस्तावेज़ सत्यापन')).toBeInTheDocument();
  });

  it('DocStatusBadge renders the Hindi label for a rejected document', () => {
    renderWithI18n(<DocStatusBadge status="REJECTED" />);
    expect(screen.getByText('अस्वीकृत')).toBeInTheDocument();
  });
});
