import axios from 'axios';
import { BaiProvider } from './bai.provider';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

function successResponse(model: string, content = 'B.AI đang trả lời.') {
  return {
    status: 200,
    data: {
      id: 'chatcmpl-bai-test',
      model,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 },
    },
  };
}

function apiError(status: number, message: string) {
  return {
    message: `Request failed with status code ${status}`,
    response: { status, data: { error: { message } }, headers: {} },
  };
}

describe('BaiProvider', () => {
  const get = jest.fn();
  const post = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    get.mockReset();
    post.mockReset();
    delete process.env.BAI_BASE_URL;
    delete process.env.BAI_MODELS;
    delete process.env.BAI_TIMEOUT_MS;
    delete process.env.BAI_MODEL_COOLDOWN_MS;
    process.env.BAI_API_KEY = 'bai-test-key';
    mockedAxios.create.mockReturnValue({ get, post } as any);
  });

  afterAll(() => {
    delete process.env.BAI_API_KEY;
  });

  it('uses the gift models in the requested priority order', async () => {
    post.mockResolvedValue(successResponse('deepseek-v4-flash'));

    const provider = new BaiProvider();
    const result = await provider.chat(
      [{ role: 'user', content: 'Hello World' }],
      { maxTokens: 1000 },
    );

    expect(provider.getModels()).toEqual([
      'deepseek-v4-flash',
      'deepseek-v4-flash-vision-exp',
      'hy3',
      'mimo-v2.5',
    ]);
    expect(mockedAxios.create).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://api.b.ai/v1',
        headers: expect.objectContaining({
          Authorization: 'Bearer bai-test-key',
        }),
      }),
    );
    expect(post).toHaveBeenCalledWith('/chat/completions', {
      model: 'deepseek-v4-flash',
      messages: [{ role: 'user', content: 'Hello World' }],
      stream: false,
      temperature: 0.7,
      max_tokens: 1000,
    });
    expect(result).toBe('B.AI đang trả lời.');
  });

  it('switches to the next gift model when quota is exhausted', async () => {
    post
      .mockRejectedValueOnce(apiError(429, 'Quota exhausted'))
      .mockResolvedValueOnce(
        successResponse(
          'deepseek-v4-flash-vision-exp',
          'Vision model hoạt động.',
        ),
      );

    const provider = new BaiProvider();
    const result = await provider.chat([{ role: 'user', content: 'Xin chào' }]);

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ model: 'deepseek-v4-flash' }),
    );
    expect(post.mock.calls[1][1]).toEqual(
      expect.objectContaining({ model: 'deepseek-v4-flash-vision-exp' }),
    );
    expect(result).toBe('Vision model hoạt động.');
  });

  it('remains disabled while the key is empty', async () => {
    delete process.env.BAI_API_KEY;
    const provider = new BaiProvider();

    await expect(provider.healthCheck()).resolves.toEqual(
      expect.objectContaining({
        available: false,
        error: 'BAI_API_KEY is not configured',
      }),
    );
    expect(get).not.toHaveBeenCalled();
  });
});
