import { act, renderHook } from '@testing-library/react';
import i18n from '@/i18n';
import useGroupForm from './useGroupForm';

vi.mock('@/hooks/common', () => {
  const empty: never[] = [];
  return { useAppSelector: () => empty };
});
vi.mock('@/hooks/useClassOptions', () => ({
  default: () => ({ subClasses: [{ label: 'Sub-class', value: '1' }] }),
}));
vi.mock('@/hooks/useLocationOptions', () => ({ default: () => ({}) }));

describe('useGroupForm validation translations', () => {
  afterEach(async () => {
    await i18n.changeLanguage('fi');
  });

  it('translates Finnish field labels and district errors', async () => {
    await i18n.changeLanguage('fi');
    const { result } = renderHook(() => useGroupForm());

    await act(async () => {
      await result.current.formMethods.trigger(['name', 'masterClass', 'class', 'subClass']);
    });
    expect(result.current.formMethods.getFieldState('name').error?.message).toBe(
      'Täytä Ryhmän nimi',
    );
    expect(result.current.formMethods.getFieldState('masterClass').error?.message).toBe(
      'Täytä Pääluokka',
    );
    expect(result.current.formMethods.getFieldState('class').error?.message).toBe('Täytä Luokka');
    expect(result.current.formMethods.getFieldState('subClass').error?.message).toBe(
      'Täytä Alaluokka',
    );

    await act(async () => {
      result.current.formMethods.setValue('subClass', {
        label: 'Koillinen suurpiiri',
        value: '1',
      });
      await result.current.formMethods.trigger('district');
    });
    expect(result.current.formMethods.getFieldState('district').error?.message).toBe(
      'Täytä Suurpiiri',
    );

    await act(async () => {
      result.current.formMethods.setValue('district', { label: 'Eteläinen', value: '2' });
      await result.current.formMethods.trigger('district');
    });
    expect(result.current.formMethods.getFieldState('district').error?.message).toBe(
      'Valittu suurpiiri ei voi kuulua valitun alaluokan alle.',
    );
  });
});
