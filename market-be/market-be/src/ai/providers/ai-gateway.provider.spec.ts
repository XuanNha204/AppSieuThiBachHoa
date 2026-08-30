import { AIGatewayProvider } from './ai-gateway.provider';
import type { NvidiaNimProvider } from './nvidia-nim.provider';
import type { OpenRouterProvider } from './openrouter.provider';

function providerMock(config: {
  configured: boolean;
  model: string;
  chat: jest.Mock;
}) {
  return {
    chat: config.chat,
    healthCheck: jest.fn().mockResolvedValue({
      available: config.configured,
      baseUrl: 'https://example.com/v1',
      model: config.model,
      models: [config.model],
      latencyMs: 1,
    }),
    getModel: jest.fn().mockReturnValue(config.model),
    getModels: jest.fn().mockReturnValue([config.model]),
    getBaseUrl: jest.fn().mockReturnValue('https://example.com/v1'),
    isConfigured: jest.fn().mockReturnValue(config.configured),
  };
}

describe('AIGatewayProvider', () => {
  beforeEach(() => {
    delete process.env.AI_PROVIDER_ORDER;
  });

  it('uses NVIDIA first and does not call OpenRouter after success', async () => {
    const nvidia = providerMock({
      configured: true,
      model: 'nvidia/model',
      chat: jest.fn().mockResolvedValue('NVIDIA OK'),
    });
    const openRouter = providerMock({
      configured: true,
      model: 'openrouter/free',
      chat: jest.fn().mockResolvedValue('OpenRouter OK'),
    });
    const gateway = new AIGatewayProvider(
      nvidia as unknown as NvidiaNimProvider,
      openRouter as unknown as OpenRouterProvider,
    );

    await expect(
      gateway.chat([{ role: 'user', content: 'Xin chào' }]),
    ).resolves.toBe('NVIDIA OK');
    expect(nvidia.chat).toHaveBeenCalledTimes(1);
    expect(openRouter.chat).not.toHaveBeenCalled();
  });

  it('switches to OpenRouter when the NVIDIA model pool fails', async () => {
    const nvidia = providerMock({
      configured: true,
      model: 'nvidia/model',
      chat: jest.fn().mockRejectedValue(new Error('NVIDIA quota exhausted')),
    });
    const openRouter = providerMock({
      configured: true,
      model: 'openrouter/free',
      chat: jest.fn().mockResolvedValue('OpenRouter fallback OK'),
    });
    const gateway = new AIGatewayProvider(
      nvidia as unknown as NvidiaNimProvider,
      openRouter as unknown as OpenRouterProvider,
    );

    await expect(
      gateway.chat([{ role: 'user', content: 'Tư vấn sản phẩm' }]),
    ).resolves.toBe('OpenRouter fallback OK');
    expect(nvidia.chat).toHaveBeenCalledTimes(1);
    expect(openRouter.chat).toHaveBeenCalledTimes(1);
    expect(gateway.getModel()).toBe('openrouter/free');
  });

  it('uses OpenRouter directly when NVIDIA is not configured', async () => {
    const nvidia = providerMock({
      configured: false,
      model: 'nvidia/model',
      chat: jest.fn(),
    });
    const openRouter = providerMock({
      configured: true,
      model: 'vendor/custom-model:free',
      chat: jest.fn().mockResolvedValue('Custom model OK'),
    });
    const gateway = new AIGatewayProvider(
      nvidia as unknown as NvidiaNimProvider,
      openRouter as unknown as OpenRouterProvider,
    );

    await expect(
      gateway.chat([{ role: 'user', content: 'Xin chào' }]),
    ).resolves.toBe('Custom model OK');
    expect(nvidia.chat).not.toHaveBeenCalled();
    expect(openRouter.chat).toHaveBeenCalledTimes(1);
  });
});
