import axios from 'axios';
import { OpenRouterProvider } from './openrouter.provider';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

function successResponse(model: string, content = 'OpenRouter đang trả lời.') {
  return {
    status: 200,
    data: {
      id: 'chatcmpl-openrouter-test',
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

describe('OpenRouterProvider', () => {
  const get = jest.fn();
  const post = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    get.mockReset();
    post.mockReset();
    delete process.env.OPENROUTER_MODELS;
    delete process.env.OPENROUTER_BASE_URL;
    delete process.env.OPENROUTER_SITE_URL;
    delete process.env.OPENROUTER_APP_NAME;
    process.env.OPENROUTER_API_KEY = 'openrouter-test-key';
    mockedAxios.create.mockReturnValue({ get, post } as any);
  });

  afterAll(() => {
    delete process.env.OPENROUTER_API_KEY;
  });

  it('uses the dynamic free-model router by default', async () => {
    process.env.OPENROUTER_SITE_URL = 'https://example.com';
    process.env.OPENROUTER_APP_NAME = 'XuanNha Xanh';
    post.mockResolvedValue(
      successResponse('nvidia/nemotron-3-ultra-550b-a55b:free'),
    );

    const provider = new OpenRouterProvider();
    const result = await provider.chat([{ role: 'user', content: 'Xin chào' }]);

    expect(mockedAxios.create).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://openrouter.ai/api/v1',
        headers: expect.objectContaining({
          Authorization: 'Bearer openrouter-test-key',
          'HTTP-Referer': 'https://example.com',
          'X-OpenRouter-Title': 'XuanNha Xanh',
        }),
      }),
    );
    expect(post).toHaveBeenCalledWith(
      '/chat/completions',
      expect.objectContaining({ model: 'openrouter/free', stream: false }),
    );
    expect(result).toBe('OpenRouter đang trả lời.');
    expect(provider.getModel()).toBe('nvidia/nemotron-3-ultra-550b-a55b:free');
  });

  it('accepts custom model IDs and switches after a quota error', async () => {
    process.env.OPENROUTER_MODELS =
      'vendor/model-one:free,vendor/model-two:free';
    post
      .mockRejectedValueOnce(apiError(429, 'Rate limit exceeded'))
      .mockResolvedValueOnce(
        successResponse('vendor/model-two:free', 'Model hai hoạt động.'),
      );

    const provider = new OpenRouterProvider();
    const result = await provider.chat([{ role: 'user', content: 'Tư vấn' }]);

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ model: 'vendor/model-one:free' }),
    );
    expect(post.mock.calls[1][1]).toEqual(
      expect.objectContaining({ model: 'vendor/model-two:free' }),
    );
    expect(result).toBe('Model hai hoạt động.');
  });

  it('stays disabled without a key', async () => {
    delete process.env.OPENROUTER_API_KEY;
    const provider = new OpenRouterProvider();

    await expect(provider.healthCheck()).resolves.toEqual(
      expect.objectContaining({
        available: false,
        error: 'OPENROUTER_API_KEY is not configured',
      }),
    );
    expect(get).not.toHaveBeenCalled();
  });

  it('validates a configured key through the authenticated key endpoint', async () => {
    get.mockResolvedValue({
      status: 200,
      data: { data: { is_free_tier: true } },
    });
    const provider = new OpenRouterProvider();

    await expect(provider.healthCheck()).resolves.toEqual(
      expect.objectContaining({ available: true }),
    );
    expect(get).toHaveBeenCalledWith('/key', { timeout: 5000 });
  });
});
