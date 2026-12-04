import { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import ProjectProgrammePdfDocument from './ProjectProgrammePdfDocument';
import { IProjectProgramme } from '@/interfaces/projectProgrammeInterfaces';

vi.mock('i18next', () => ({ t: (key: string) => key }));

vi.mock('@/components/Report/PdfReports/reportHeaders/DocumentHeader', () => ({
  __esModule: true,
  default: ({ title, subtitleOne }: { title: string; subtitleOne?: string }) => (
    <div data-testid="pdf-header">{`${title}|${subtitleOne}`}</div>
  ),
}));

vi.mock('@react-pdf/renderer', () => {
  const passthrough = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    StyleSheet: { create: (styles: unknown) => styles },
    Document: passthrough,
    Page: passthrough,
    View: passthrough,
    Image: ({ src }: { src: string }) => <img src={src} alt="Location map" />,
    Text: ({
      children,
      render,
    }: {
      children?: ReactNode;
      render?: (args: { pageNumber: number; totalPages: number }) => ReactNode;
    }) => <span>{render ? render({ pageNumber: 1, totalPages: 1 }) : children}</span>,
    Link: ({ children, src }: { children?: ReactNode; src: string }) => (
      <a href={src}>{children}</a>
    ),
  };
});

const sections = [
  { id: 'basicInfo' as const, label: 'Basic info' },
  { id: 'maintenanceNeeds' as const, label: 'Maintenance' },
];

function renderDocument(projectProgramme: IProjectProgramme, locationMapSrc?: string) {
  return render(
    <ProjectProgrammePdfDocument
      projectProgramme={projectProgramme}
      sections={sections}
      projectName="Mock project"
      createdDate="5.10.2026"
      locationMapSrc={locationMapSrc}
    />,
  );
}

describe('ProjectProgrammePdfDocument', () => {
  it('renders draft tag, section titles, values and dashes for empty fields', () => {
    renderDocument({
      id: '1',
      status: 'DRAFT',
      briefProjectProgramme: true,
      basicInfo: {
        projectName: 'Mock project',
        district: { name: 'Kallio' },
        summary: 'Summary text',
        links: [
          { value: 'https://hel.fi', description: 'City website' },
          { value: 'www.news.com', description: 'News' },
          { value: 'pw:some-link' },
          { value: 'ftp://example.com' },
          { value: 'javascript:alert(1)' },
        ],
      },
    });

    expect(screen.getByTestId('pdf-header')).toHaveTextContent(
      'projectProgrammeForm.pdfTitleBrief|Mock project',
    );
    expect(screen.getByText('projectProgrammeForm.draftStatus')).toBeInTheDocument();
    expect(screen.getByText('Basic info')).toBeInTheDocument();
    expect(screen.getByText('Maintenance')).toBeInTheDocument();
    expect(screen.getByText('Kallio')).toBeInTheDocument();
    expect(screen.getByText('Summary text')).toBeInTheDocument();
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'https://hel.fi' })).toHaveAttribute(
      'href',
      'https://hel.fi/',
    );
    expect(screen.getByText('City website')).toBeInTheDocument();
    expect(screen.getByText('News')).toBeInTheDocument();
    expect(screen.getByText('www.news.com')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'www.news.com' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'pw:some-link' })).toHaveAttribute(
      'href',
      'pw:some-link',
    );
    expect(screen.getByText('ftp://example.com')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'ftp://example.com' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'javascript:alert(1)' })).not.toBeInTheDocument();
    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.queryByText('projectProgrammeForm.locationSectionTitle')).not.toBeInTheDocument();
  });

  it.each([true, false])('renders the location map for brief=%s', (isBrief) => {
    renderDocument({ id: '1', briefProjectProgramme: isBrief }, 'blob:location-map');

    expect(screen.getByText('projectProgrammeForm.locationSectionTitle')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Location map' })).toHaveAttribute(
      'src',
      'blob:location-map',
    );
    expect(
      screen
        .getByRole('img', { name: 'Location map' })
        .compareDocumentPosition(screen.getByText('Basic info')),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      screen.getByText('Basic info').compareDocumentPosition(screen.getByText('Maintenance')),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('renders complete tag and full title for an extended programme', () => {
    renderDocument({ id: '1', status: 'COMPLETE', briefProjectProgramme: false });

    expect(screen.getByText('projectProgrammeForm.completeStatus')).toBeInTheDocument();
    expect(screen.queryByText('projectProgrammeForm.draftStatus')).not.toBeInTheDocument();
    expect(screen.getByTestId('pdf-header')).toHaveTextContent('projectProgrammeForm.pdfTitle|');
    expect(screen.getByText('projectProgrammeForm.strategyGoals')).toBeInTheDocument();
  });
});
