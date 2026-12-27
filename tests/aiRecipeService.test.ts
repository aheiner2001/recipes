import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRecipeExtractorService, normalizeAiRecipe } from '../src/services/aiRecipeService';

const service = new AiRecipeExtractorService('https://example.invalid/ai');
const response = (status: number, payload: unknown) => new Response(JSON.stringify(payload), { status });
const valid = { title: 'Soup', category: 'Soups & Salads', ingredients: ['Water'], instructions: ['Heat'] };

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('AI recipe extraction', () => {
  it('automatically retries one transient server failure with the same payload', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(response(503, { error: 'Temporary failure' }))
      .mockResolvedValueOnce(response(200, { recipe: valid }));
    vi.stubGlobal('fetch', fetchMock);
    const onRetry = vi.fn();
    await expect(service.extractFromInput({ text: 'Soup notes', onRetry })).resolves.toMatchObject(valid);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].body).toBe(fetchMock.mock.calls[1][1].body);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('retries a network error but never more than once', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Network offline'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(service.extractFromInput({ text: 'Soup notes' })).rejects.toThrow('Could not reach');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('aborts a timed-out request, then retries once with a fresh signal', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementationOnce((_url, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      })
    ).mockResolvedValueOnce(response(200, { recipe: valid }));
    vi.stubGlobal('fetch', fetchMock);
    const result = service.extractFromInput({ text: 'Soup notes' });
    await vi.advanceTimersByTimeAsync(35_750);
    await expect(result).resolves.toMatchObject(valid);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(false);
  });

  it('does not spend more requests on quota or invalid input failures', async () => {
    for (const status of [429, 400, 403, 422]) {
      const fetchMock = vi.fn().mockResolvedValue(response(status, { error: 'Unretryable' }));
      vi.stubGlobal('fetch', fetchMock);
      await expect(service.extractFromInput({ text: 'Soup notes' })).rejects.toThrow('Unretryable');
      expect(fetchMock).toHaveBeenCalledOnce();
    }
  });

  it('retries an invalid success payload and returns only a usable recipe', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(response(200, { recipe: { title: 42 } }))
      .mockResolvedValueOnce(response(200, { recipe: valid }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(service.extractFromInput({ text: 'Soup notes' })).resolves.toMatchObject(valid);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('normalizes manual AI JSON without accepting invalid categories or non-string arrays', () => {
    expect(normalizeAiRecipe({ title: ' Soup ', category: 'Invalid', servings: 4, ingredients: [' water ', 2, ''] }))
      .toMatchObject({ title: 'Soup', category: undefined, servings: '4', ingredients: ['water'] });
    expect(() => normalizeAiRecipe({ ingredients: [null, 3] })).toThrow('usable recipe');
    expect(() => normalizeAiRecipe([])).toThrow('recipe object');
  });

  it('rejects empty input before contacting the worker', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(service.extractFromInput({ text: ' ' })).rejects.toThrow('recipe photo');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
