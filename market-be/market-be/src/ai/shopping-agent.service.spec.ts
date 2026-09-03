jest.mock('../users/users.service', () => ({
  UsersService: class UsersService {},
}));

import {
  extractBudgetVnd,
  isBudgetShoppingRequest,
  ShoppingAgentService,
} from './shopping-agent.service';

const products = [
  {
    _id: 'meat-1',
    name: 'Thịt gà',
    price: 150_000,
    stock: 5,
    category: 'meat',
    unit: 'kg',
  },
  {
    _id: 'veg-1',
    name: 'Rau cải',
    price: 40_000,
    stock: 3,
    category: 'vegetable',
    unit: 'bó',
  },
  {
    _id: 'grain-1',
    name: 'Gạo',
    price: 60_000,
    stock: 10,
    category: 'grain',
    unit: 'kg',
  },
  {
    _id: 'spice-1',
    name: 'Nước mắm',
    price: 20_000,
    stock: 10,
    category: 'spice',
    unit: 'chai',
  },
  {
    _id: 'cleaning-1',
    name: 'Nước lau nhà',
    price: 10_000,
    stock: 10,
    category: 'cleaning',
    unit: 'chai',
  },
  {
    _id: 'too-expensive',
    name: 'Hải sản cao cấp',
    price: 500_000,
    stock: 10,
    category: 'seafood',
    unit: 'kg',
  },
];

describe('shopping agent budget parsing', () => {
  it.each([
    ['Tôi có 400k', 400_000],
    ['Ngân sách 400 nghìn', 400_000],
    ['Tài chính 1,5 triệu', 1_500_000],
    ['Trong khoảng 400.000đ', 400_000],
    ['My budget is 400 thousand', 400_000],
  ])('parses %s', (message, expected) => {
    expect(extractBudgetVnd(message)).toBe(expected);
  });

  it('only activates for a budget plus a shopping or meal request', () => {
    expect(
      isBudgetShoppingRequest(
        'Tài chính tôi có 400k, giúp tôi chọn nguyên liệu đủ cho buổi tối',
      ),
    ).toBe(true);
    expect(isBudgetShoppingRequest('Thịt gà giá bao nhiêu?')).toBe(false);
    expect(isBudgetShoppingRequest('Tôi có 400k trong tài khoản')).toBe(false);
    expect(
      isBudgetShoppingRequest(
        'I have 400k, choose ingredients for dinner and add them to my cart',
      ),
    ).toBe(true);
  });
});

describe('ShoppingAgentService', () => {
  const chatJson = jest.fn();
  const addToCart = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    addToCart.mockResolvedValue({});
  });

  it('validates the AI plan and never exceeds the customer budget', async () => {
    chatJson.mockResolvedValue({
      parsed: {
        menu: 'Gà ăn cùng rau',
        items: [
          { productId: 'meat-1', quantity: 2, reason: 'Món chính' },
          { productId: 'veg-1', quantity: 3, reason: 'Ăn kèm' },
          { productId: 'grain-1', quantity: 1 },
          { productId: 'cleaning-1', quantity: 1 },
          { productId: 'unknown', quantity: 1 },
        ],
      },
    });
    const service = new ShoppingAgentService(
      { chatJson } as any,
      { addToCart } as any,
    );

    const result = await service.planAndAdd(
      'Tôi có 400k, chọn nguyên liệu cho bữa tối',
      'user-1',
      products,
    );

    expect(result?.agent.permission).toBe('add_to_cart_only');
    expect(result?.agent.status).toBe('completed');
    expect(result?.agent.total).toBe(380_000);
    expect(result?.agent.total).toBeLessThanOrEqual(result!.agent.budget);
    expect(result?.agent.items.map((item) => item.productId)).toEqual([
      'meat-1',
      'veg-1',
    ]);
    expect(addToCart).toHaveBeenNthCalledWith(1, 'user-1', {
      productId: 'meat-1',
      quantity: 2,
    });
    expect(addToCart).toHaveBeenNthCalledWith(2, 'user-1', {
      productId: 'veg-1',
      quantity: 2,
    });
  });

  it('reports a partial result when stock changes during execution', async () => {
    chatJson.mockResolvedValue({
      parsed: {
        items: [
          { productId: 'meat-1', quantity: 1 },
          { productId: 'veg-1', quantity: 1 },
        ],
      },
    });
    addToCart
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('Insufficient stock'));
    const service = new ShoppingAgentService(
      { chatJson } as any,
      { addToCart } as any,
    );

    const result = await service.planAndAdd(
      'Ngân sách 400 nghìn cho bữa tối',
      'user-1',
      products,
    );

    expect(result?.agent.status).toBe('partial');
    expect(result?.agent.items.length).toBeGreaterThanOrEqual(1);
    expect(result?.agent.failedItems).toEqual([
      expect.objectContaining({ productId: 'veg-1' }),
    ]);
  });

  it('uses a deterministic food-only fallback when the model is unavailable', async () => {
    chatJson.mockRejectedValue(new Error('All models unavailable'));
    const service = new ShoppingAgentService(
      { chatJson } as any,
      { addToCart } as any,
    );

    const result = await service.planAndAdd(
      'Tôi có 400k, hãy chọn nguyên liệu nấu ăn',
      'user-1',
      products,
    );

    expect(result?.agent.status).toBe('completed');
    expect(result?.agent.total).toBeLessThanOrEqual(400_000);
    expect(result?.agent.items.length).toBeGreaterThanOrEqual(3);
    expect(
      result?.agent.items.some((item) => item.productId === 'cleaning-1'),
    ).toBe(false);
    expect(
      result?.agent.items.some((item) => item.productId === 'too-expensive'),
    ).toBe(false);
  });

  it('returns the cart-only agent result in English when requested', async () => {
    chatJson.mockRejectedValue(new Error('All models unavailable'));
    const service = new ShoppingAgentService(
      { chatJson } as any,
      { addToCart } as any,
    );

    const result = await service.planAndAdd(
      'I have 400k, choose ingredients for dinner',
      'user-1',
      products,
      'en',
    );

    expect(result?.reply).toContain('added');
    expect(result?.reply).toContain('no order or payment was created');
    expect(result?.agent.permission).toBe('add_to_cart_only');
  });
});
