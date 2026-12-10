import axios from 'axios';
import { hashTagsApi, sortByHashtagName } from './hashTagsApi';
import { setupStore } from '@/store';
import { API_URL } from '@/config/env';
import { mockHashTags } from '@/mocks/mockHashTags';
import { IHashTag } from '@/interfaces/hashTagsInterfaces';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('axios');
const mockedAxios = axios as Mocked<typeof axios> & MockedFunction<typeof axios>;

const { hashTags, popularHashTags } = mockHashTags.data;

const setupStoreWithHashTags = async () => {
  const store = setupStore();
  mockedAxios.mockResolvedValueOnce(mockHashTags);
  await store.dispatch(hashTagsApi.endpoints.getHashTags.initiate());
  return store;
};

const selectHashTags = (store: ReturnType<typeof setupStore>) =>
  hashTagsApi.endpoints.getHashTags.select()(store.getState()).data;

const notificationMessages = (store: ReturnType<typeof setupStore>) =>
  store.getState().notifications.map(({ message }) => message);

describe('hashTagsApi', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getHashTags', () => {
    it('GETs the hashtags and sorts both lists by name', async () => {
      const store = await setupStoreWithHashTags();

      expect(mockedAxios).toHaveBeenCalledWith(
        expect.objectContaining({ url: `${API_URL}/project-hashtags/` }),
      );
      expect(selectHashTags(store)).toStrictEqual({
        hashTags: sortByHashtagName(hashTags),
        popularHashTags: sortByHashtagName(popularHashTags),
      });
    });

    it('notifies an error when loading fails', async () => {
      const store = setupStore();
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await store.dispatch(hashTagsApi.endpoints.getHashTags.initiate());

      expect(notificationMessages(store)).toEqual(['hashtagGetError']);
    });
  });

  describe('patchHashTag', () => {
    it('replaces the patched hashtag in both lists and notifies success', async () => {
      const store = await setupStoreWithHashTags();
      const popular = popularHashTags[0];
      const patched: IHashTag = { ...popular, archived: true };
      mockedAxios.mockResolvedValueOnce({ data: patched });

      await store
        .dispatch(
          hashTagsApi.endpoints.patchHashTag.initiate({
            id: popular.id,
            data: { archived: true },
          }),
        )
        .unwrap();

      expect(mockedAxios).toHaveBeenLastCalledWith(
        expect.objectContaining({
          url: `${API_URL}/project-hashtags/${popular.id}/`,
          method: 'PATCH',
          data: { archived: true },
        }),
      );
      const cached = selectHashTags(store);
      expect(cached?.hashTags.find(({ id }) => id === popular.id)).toStrictEqual(patched);
      expect(cached?.popularHashTags.find(({ id }) => id === popular.id)).toStrictEqual(patched);
      expect(notificationMessages(store)).toEqual(['hashtagPatchSuccess']);
    });

    it('keeps the cache and notifies an error on failure', async () => {
      const store = await setupStoreWithHashTags();
      const before = selectHashTags(store);
      mockedAxios.mockRejectedValueOnce(new Error('API error'));

      await store.dispatch(
        hashTagsApi.endpoints.patchHashTag.initiate({
          id: hashTags[0].id,
          data: { archived: true },
        }),
      );

      expect(selectHashTags(store)).toBe(before);
      expect(notificationMessages(store)).toEqual(['hashtagPatchError']);
    });
  });

  describe('postHashTag', () => {
    const newHashTag: IHashTag = {
      id: 'hashtag-new',
      value: 'aakkonen',
      usageCount: 0,
      archived: false,
      createdDate: '2023-08-04T15:51:02.348709+03:00',
    };

    it('POSTs and inserts the new hashtag in sorted order', async () => {
      const store = await setupStoreWithHashTags();
      mockedAxios.post.mockResolvedValueOnce({ data: newHashTag });

      await store
        .dispatch(hashTagsApi.endpoints.postHashTag.initiate({ value: 'aakkonen' }))
        .unwrap();

      expect(mockedAxios.post).toHaveBeenCalledWith(`${API_URL}/project-hashtags/`, {
        value: 'aakkonen',
      });
      expect(selectHashTags(store)?.hashTags).toStrictEqual(
        sortByHashtagName([...hashTags, newHashTag]),
      );
      expect(notificationMessages(store)).toEqual(['hashtagPostSuccess']);
    });

    it('keeps validation errors and does not toast when field errors are present', async () => {
      const store = await setupStoreWithHashTags();
      const validationError = {
        status: 400,
        message: 'Bad Request',
        errors: [{ attr: 'value', code: 'unique', detail: 'Already exists' }],
      };
      mockedAxios.post.mockRejectedValueOnce(validationError);

      await expect(
        store.dispatch(hashTagsApi.endpoints.postHashTag.initiate({ value: 'x' })).unwrap(),
      ).rejects.toEqual({ status: 400, data: expect.objectContaining(validationError) });

      expect(notificationMessages(store)).toEqual([]);
    });

    it('maps the default DRF duplicate error into a hashtagUnique field error', async () => {
      const store = await setupStoreWithHashTags();
      mockedAxios.post.mockRejectedValueOnce({
        status: 400,
        message: 'Request failed with status code 400',
        value: ['Hashtag already exists with the same name'],
      });

      await expect(
        store.dispatch(hashTagsApi.endpoints.postHashTag.initiate({ value: 'x' })).unwrap(),
      ).rejects.toEqual({
        status: 400,
        data: expect.objectContaining({
          errors: [
            {
              attr: 'value',
              code: 'hashtagUnique',
              detail: 'Hashtag already exists with the same name',
            },
          ],
        }),
      });

      expect(notificationMessages(store)).toEqual([]);
    });

    it('notifies an error when the failure has no field errors', async () => {
      const store = await setupStoreWithHashTags();
      mockedAxios.post.mockRejectedValueOnce({ status: 500, message: 'Server error' });

      await store.dispatch(hashTagsApi.endpoints.postHashTag.initiate({ value: 'x' }));

      expect(notificationMessages(store)).toEqual(['hashtagPostError']);
    });
  });
});
