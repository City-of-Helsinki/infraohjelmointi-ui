import { act, within } from '@testing-library/react';
import { renderWithProviders } from '@/utils/testUtils';
import { Route } from 'react-router';
import ReportsView from './ReportsView';
import { reportGroups, reports } from '@/interfaces/reportInterfaces';

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const render = async () =>
  await act(async () => renderWithProviders(<Route path="*" element={<ReportsView />} />));

describe('ReportsView', () => {
  it('renders the view', async () => {
    const { findByTestId } = await render();

    expect(await findByTestId('reports-view')).toBeInTheDocument();
    expect(await findByTestId('reports-title')).toBeInTheDocument();

    for (const r of reports) {
      expect(await findByTestId(`report-row-${r}`)).toBeInTheDocument();
    }
  });

  it('renders each report under its group subtitle', async () => {
    const { findByTestId } = await render();

    for (const group of reportGroups) {
      const section = await findByTestId(`reports-group-${group.id}`);
      expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
        `reportGroups.${group.id}`,
      );
      for (const r of group.reports) {
        expect(within(section).getByTestId(`report-row-${r}`)).toBeInTheDocument();
      }
    }
  });

  it('renders a row for each report type', async () => {
    const { findByTestId } = await render();

    for (const r of reports) {
      const row = await findByTestId(`report-row-${r}`);
      expect(row).toBeInTheDocument();
      expect(await findByTestId(`report-title-${r}`)).toHaveTextContent(`report.${r}.rowTitle`);
      expect(within(row).getByRole('button', { name: 'downloadPdf' })).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: 'downloadCsv' })).toBeInTheDocument();
    }
  });
});
