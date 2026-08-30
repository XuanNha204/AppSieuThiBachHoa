import axios from 'axios';
import { NvidiaNimProvider } from './nvidia-nim.provider';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

function successResponse(model: string, content = 'Dạ, em có thể hỗ trợ ạ.') {
  return {
    status: 200,
    data: {
      id: 'chatcmpl-test',
      model,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 8, total_tokens: 18 },
    },
  };
}

function apiError(status: number, detail: string) {
  return {
    message: `Request failed with status code ${status}`,
    response: {
      status,
      data: { detail },
      headers: {},
    },
  };
}

describe('NvidiaNimProvider', () => {
  const get = jest.fn();
  const post = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    get.mockReset();
    post.mockReset();
    delete process.env.AI_BASE_URL;
    delete process.env.AI_MODEL;
    delete process.env.AI_MODELS;
    delete process.env.AI_THINKING;
    delete process.env.AI_TIMEOUT_MS;
    delete process.env.AI_MODEL_COOLDOWN_MS;
    delete process.env.NVIDIA_API_KEY;
    process.env.AI_API_KEY = 'test-api-key';
    mockedAxios.create.mockReturnValue({ get, post } as any);
  });

  afterAll(() => {
    delete process.env.AI_API_KEY;
  });

  it('uses the first configured model and OpenAI-compatible field names', async () => {
    post.mockResolvedValue(
      successResponse('deepseek-ai/deepseek-v4-flash-0731'),
    );

    const provider = new NvidiaNimProvider();
    const result = await provider.chat(
      [{ role: 'user', content: 'Xin chào' }],
      { maxTokens: 300 },
    );

    expect(mockedAxios.create).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://integrate.api.nvidia.com/v1',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-api-key',
        }),
      }),
    );
    expect(post).toHaveBeenCalledWith('/chat/completions', {
      model: 'deepseek-ai/deepseek-v4-flash-0731',
      messages: [{ role: 'user', content: 'Xin chào' }],
      temperature: 0.7,
      top_p: 0.95,
      max_tokens: 300,
      stream: false,
      chat_template_kwargs: { thinking: false },
    });
    expect(result).toBe('Dạ, em có thể hỗ trợ ạ.');
  });

  it('switches to the next model when the first model exhausts its quota', async () => {
    process.env.AI_MODELS =
      'deepseek-ai/deepseek-v4-flash-0731,moonshotai/kimi-k3,deepseek-ai/deepseek-v4-pro-0813';
    post
      .mockRejectedValueOnce(apiError(429, 'Rate limit or quota exhausted'))
      .mockResolvedValueOnce(
        successResponse('moonshotai/kimi-k3', 'Dạ, Kimi đang trả lời.'),
      );

    const provider = new NvidiaNimProvider();
    const result = await provider.chat([
      { role: 'user', content: 'Tư vấn sản phẩm' },
    ]);

    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0][1]).toEqual(
      expect.objectContaining({
        model: 'deepseek-ai/deepseek-v4-flash-0731',
      }),
    );
    expect(post.mock.calls[1][1]).toEqual(
      expect.objectContaining({
        model: 'moonshotai/kimi-k3',
        reasoning_effort: 'low',
      }),
    );
    expect(result).toBe('Dạ, Kimi đang trả lời.');
    expect(provider.getModel()).toBe('moonshotai/kimi-k3');
  });

  it('keeps an exhausted model on cooldown for the next request', async () => {
    process.env.AI_MODELS =
      'deepseek-ai/deepseek-v4-flash-0731,moonshotai/kimi-k3';
    post
      .mockRejectedValueOnce(apiError(429, 'Quota exhausted'))
      .mockResolvedValueOnce(successResponse('moonshotai/kimi-k3'))
      .mockResolvedValueOnce(successResponse('moonshotai/kimi-k3'));

    const provider = new NvidiaNimProvider();
    await provider.chat([{ role: 'user', content: 'Lần một' }]);
    await provider.chat([{ role: 'user', content: 'Lần hai' }]);

    expect(post).toHaveBeenCalledTimes(3);
    expect(post.mock.calls[2][1]).toEqual(
      expect.objectContaining({ model: 'moonshotai/kimi-k3' }),
    );
  });

  it('does not cycle models when the API key is unauthorized', async () => {
    process.env.AI_MODELS =
      'deepseek-ai/deepseek-v4-flash-0731,moonshotai/kimi-k3';
    post.mockRejectedValueOnce(apiError(401, 'Unauthorized'));

    const provider = new NvidiaNimProvider();

    await expect(
      provider.chat([{ role: 'user', content: 'Xin chào' }]),
    ).rejects.toEqual(
      expect.objectContaining({
        response: expect.objectContaining({ status: 401 }),
      }),
    );
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('reports a clear health error without a request when the key is missing', async () => {
    delete process.env.AI_API_KEY;
    const provider = new NvidiaNimProvider();

    await expect(provider.healthCheck()).resolves.toEqual(
      expect.objectContaining({
        available: false,
        error: 'AI_API_KEY/NVIDIA_API_KEY is not configured',
      }),
    );
    expect(get).not.toHaveBeenCalled();
  });
});
