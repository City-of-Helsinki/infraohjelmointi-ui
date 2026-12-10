import ProjectTalpaForm, { mapTalpaFormToRequest } from './ProjectTalpaForm';
import { BudgetItemNumber } from './budgetItemNumber';
import { IProjectTalpaForm } from '@/interfaces/formInterfaces';
import { IOption } from '@/interfaces/common';
import { preConstructionTemplateProjectOptions } from './templateProjectOptions';
import {
  ITalpaProjectOpening,
  TalpaPriority,
  TalpaReadiness,
  TalpaSubject,
} from '@/interfaces/talpaInterfaces';
import { renderWithProviders } from '@/utils/testUtils';
import { Route } from 'react-router';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import mockTalpaProject from '@/mocks/mockTalpaProject';
import { saveAs } from 'file-saver';
import { downloadExcel } from '@/services/talpaServices';
import type { MockedFunction } from 'vitest';

vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

vi.mock('@/services/talpaServices', () => ({
  downloadExcel: vi.fn(),
}));

const mockPostTalpaProjectOpening = vi.fn();
const mockPatchTalpaProjectOpening = vi.fn();
let mockTalpaProjectData: ITalpaProjectOpening | null = null;

vi.mock('@/api/talpaApi', () => {
  const emptyList: never[] = [];
  return {
    useGetTalpaProjectOpeningByProjectQuery: () => ({ data: mockTalpaProjectData }),
    usePostTalpaProjectOpeningMutation: () => [mockPostTalpaProjectOpening, { isLoading: false }],
    usePatchTalpaProjectOpeningMutation: () => [mockPatchTalpaProjectOpening, { isLoading: false }],
    useGetTalpaProjectRangesQuery: () => ({ data: emptyList }),
    useGetTalpaProjectTypesQuery: () => ({ data: emptyList }),
    useGetTalpaServiceClassesQuery: () => ({ data: emptyList }),
    useGetTalpaAssetClassesQuery: () => ({ data: emptyList }),
  };
});

vi.mock('react-i18next', async () => (await import('@/mocks/mockI18next')).default());

const downloadExcelMock = downloadExcel as MockedFunction<typeof downloadExcel>;
const saveAsMock = saveAs as MockedFunction<typeof saveAs>;

const resolvedMutation = (data: ITalpaProjectOpening) => ({
  unwrap: () => Promise.resolve(data),
});

async function render(talpaProjectOverrides: Partial<ITalpaProjectOpening> = {}) {
  mockTalpaProjectData = { ...mockTalpaProject, ...talpaProjectOverrides };
  return await act(async () =>
    renderWithProviders(<Route path="/" element={<ProjectTalpaForm project={null} />} />),
  );
}

describe('talpa form', () => {
  describe('map talpa form data to request', () => {
    it('maps a creation request for a pre-construction project', () => {
      // Real option: its descriptive label exceeds the API's 50-char limit, so only the code may be sent
      const templateOption: IOption = preConstructionTemplateProjectOptions[0];

      const formData: IProjectTalpaForm = {
        budgetItemNumber: BudgetItemNumber.PreConstruction,
        budgetAccount: '8 03 01 01 Uudisrakentaminen',
        projectNumberRange: { label: 'Range Label', value: 'range-1' },
        templateProject: templateOption,
        projectType: { label: 'Type', value: 'type-1' },
        priority: { label: 'Priority', value: 'project-type-id' },
        projectName: 'Talpa Demo',
        projectStart: '01.12.2025',
        projectEnd: '31.12.2025',
        streetAddress: 'Testikatu 1',
        postalCode: '00100',
        responsiblePerson: 'Jane Doe',
        responsiblePersonEmail: 'jane@example.com',
        serviceClass: { label: 'SC 01', value: 'service-1' },
        assetClass: { label: 'Asset / class', value: 'asset-1' },
        profileName: 'Profile A',
        holdingTime: 12,
        investmentProfile: 'Infra',
        readiness: { label: TalpaReadiness.Kesken, value: TalpaReadiness.Kesken },
      };

      const request = mapTalpaFormToRequest(formData, 'create', 'project-1');

      expect(request).toEqual({
        subject: TalpaSubject.Uusi,
        budgetAccount: '8 03 01 01 Uudisrakentaminen',
        projectNumberRangeId: 'range-1',
        templateProject: '2814E00005',
        projectTypeId: 'project-type-id',
        priority: TalpaPriority.Normaali,
        projectName: 'Talpa Demo',
        projectStartDate: '2025-12-01',
        projectEndDate: '2025-12-31',
        streetAddress: 'Testikatu 1',
        postalCode: '00100',
        responsiblePerson: 'Jane Doe',
        responsiblePersonEmail: 'jane@example.com',
        serviceClassId: 'service-1',
        assetClassId: 'asset-1',
        profileName: 'Profile A',
        investmentProfile: 'Infra',
        readiness: TalpaReadiness.Kesken,
        project: 'project-1',
      });
    });

    it('maps an update request and falls back to defaults when values are missing', () => {
      const formData: IProjectTalpaForm = {
        id: 'talpa-123',
        budgetItemNumber: BudgetItemNumber.InfraInvestment,
        budgetAccount: '',
        projectNumberRange: null,
        templateProject: 'Infra Template',
        projectType: null,
        priority: null,
        projectName: '',
        projectStart: '2025-05-01T00:00:00Z',
        projectEnd: null,
        streetAddress: '',
        postalCode: '',
        responsiblePerson: '',
        responsiblePersonEmail: '',
        serviceClass: null,
        assetClass: null,
        profileName: '',
        holdingTime: null,
        investmentProfile: '',
        readiness: { label: TalpaReadiness.Valmis, value: TalpaReadiness.Valmis },
      };

      const request = mapTalpaFormToRequest(formData, 'update', 'project-2');

      expect(request).toEqual({
        subject: TalpaSubject.Muutos,
        budgetAccount: '',
        projectNumberRangeId: '',
        templateProject: 'Infra Template',
        projectTypeId: '',
        priority: TalpaPriority.Normaali,
        projectName: '',
        projectStartDate: '2025-05-01',
        projectEndDate: null,
        streetAddress: '',
        postalCode: '',
        responsiblePerson: '',
        responsiblePersonEmail: '',
        serviceClassId: '',
        assetClassId: '',
        profileName: '',
        investmentProfile: '',
        readiness: TalpaReadiness.Valmis,
        project: 'project-2',
      });
    });

    it('sends an empty template project when the pre-construction select has been reset', () => {
      // Switching budget item from infra to pre-construction resets the field to ''
      const formData = {
        budgetItemNumber: BudgetItemNumber.PreConstruction,
        templateProject: '',
        readiness: { label: TalpaReadiness.Kesken, value: TalpaReadiness.Kesken },
      } as IProjectTalpaForm;

      expect(mapTalpaFormToRequest(formData, 'create', 'project-3').templateProject).toBe('');
    });
  });

  describe('pre-construction template project', () => {
    it('shows the saved code with its description and marks the select as required', async () => {
      await render({
        templateProject: '2814E00005',
        projectNumberRange: {
          ...mockTalpaProject.projectNumberRange,
          projectTypePrefix: BudgetItemNumber.PreConstruction,
        },
      });

      const select = screen.getByRole('combobox', { name: /projectTalpaForm\.templateProject/i });
      expect(select).toHaveAccessibleName(
        expect.stringContaining(preConstructionTemplateProjectOptions[0].label),
      );
      expect(select).toHaveAccessibleName(expect.stringMatching(/Pakollinen\.$/));
    });
  });

  describe('talpa project locked', () => {
    it('should disable fields when talpa project is locked', async () => {
      await render({ isLocked: true });

      expect(screen.getByRole('radio', { name: /infraInvestment/i })).toBeDisabled();
      expect(screen.getByRole('radio', { name: /preConstruction/i })).toBeDisabled();

      expect(screen.getByText('projectTalpaForm.projectSentText')).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /budgetAccount/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /projectNumberRange/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('textbox', { name: /templateProject/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /projectType/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('button', { name: /priority/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('textbox', { name: /projectName/i })).toBeDisabled();

      expect(screen.getByRole('textbox', { name: /projectStart/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /projectEnd/i })).toBeDisabled();

      expect(screen.getByRole('textbox', { name: /streetAddress/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /postalCode/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /responsiblePerson(?!Email)/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /responsiblePersonEmail/i })).toBeDisabled();

      expect(screen.getByRole('combobox', { name: /serviceClass/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('combobox', { name: /assetClass/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      expect(screen.getByRole('textbox', { name: /profileName/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /holdingTime/i })).toBeDisabled();
      expect(screen.getByRole('textbox', { name: /investmentProfile/i })).toBeDisabled();
      expect(screen.getByRole('combobox', { name: /readiness/i })).toHaveAttribute(
        'aria-disabled',
        'true',
      );

      expect(screen.getByRole('button', { name: /saveInformation/i })).toBeDisabled();
    });
  });

  describe('submit form', () => {
    beforeEach(() => {
      vi.clearAllMocks();
      mockPatchTalpaProjectOpening.mockReturnValue(resolvedMutation(mockTalpaProject));
      mockPostTalpaProjectOpening.mockReturnValue(resolvedMutation(mockTalpaProject));
    });

    it('downloads talpa excel after updating an existing talpa project', async () => {
      const excelBlob = new Blob(['excel-content']);
      downloadExcelMock.mockResolvedValueOnce({ blob: excelBlob, fileName: 'talpa.xlsx' });

      const { user } = await render();
      await user.click(screen.getByRole('button', { name: 'saveInformation' }));

      await waitFor(() => {
        expect(downloadExcelMock).toHaveBeenCalledWith(mockTalpaProject.id);
        expect(saveAsMock).toHaveBeenCalledWith(excelBlob, 'talpa.xlsx');
      });
    });

    it('includes a date typed in the focused date field when saving', async () => {
      const { user } = await render();
      const projectStart = screen.getByRole('textbox', { name: /projectStart/i });

      await user.click(projectStart);
      fireEvent.input(projectStart, { target: { value: '01.03.2026' } });
      await user.click(screen.getByRole('button', { name: 'saveInformation' }));

      await waitFor(() => {
        expect(mockPatchTalpaProjectOpening).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ projectStartDate: '2026-03-01' }),
          }),
        );
      });
    });
  });
});
