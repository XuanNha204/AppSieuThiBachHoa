import { rankPersonalizedProducts } from './recommendation.utils';

const products = [
  {
    _id: 'fruit-1',
    name: 'Táo',
    category: 'fruit',
    stock: 10,
    createdAt: '2026-08-01T00:00:00.000Z',
  },
  {
    _id: 'meat-1',
    name: 'Thịt heo',
    category: 'meat',
    stock: 10,
    createdAt: '2026-07-01T00:00:00.000Z',
  },
  {
    _id: 'meat-2',
    name: 'Thịt bò',
    category: 'meat',
    stock: 10,
    createdAt: '2026-06-01T00:00:00.000Z',
  },
  {
    _id: 'drink-1',
    name: 'Nước ép',
    category: 'drink',
    stock: 0,
    createdAt: '2026-08-20T00:00:00.000Z',
  },
];

describe('rankPersonalizedProducts', () => {
  it('pushes the most purchased personal category and its products first', () => {
    const result = rankPersonalizedProducts({
      products,
      userOrders: [
        {
          items: [
            { productId: 'meat-1', quantity: 5 },
            { productId: 'fruit-1', quantity: 1 },
          ],
        },
      ],
      globalOrders: [{ items: [{ productId: 'fruit-1', quantity: 100 }] }],
      favoriteProductIds: [],
      now: new Date('2026-08-31T00:00:00.000Z'),
    });

    expect(result.personalized).toBe(true);
    expect(result.categoryOrder[0]).toBe('meat');
    expect(result.rankedProducts[0].productId).toBe('meat-1');
    expect(result.rankedProducts[0].reason).toBe('Sản phẩm bạn thường mua');
  });

  it('uses favorites as a personal signal when purchase history is empty', () => {
    const result = rankPersonalizedProducts({
      products,
      userOrders: [],
      globalOrders: [],
      favoriteProductIds: ['fruit-1'],
      now: new Date('2026-08-31T00:00:00.000Z'),
    });

    expect(result.personalized).toBe(true);
    expect(result.categoryOrder[0]).toBe('fruit');
    expect(result.rankedProducts[0]).toMatchObject({
      productId: 'fruit-1',
      reason: 'Sản phẩm bạn đã yêu thích',
    });
  });

  it('falls back to global purchase popularity for a new account', () => {
    const result = rankPersonalizedProducts({
      products,
      userOrders: [],
      globalOrders: [
        { items: [{ productId: 'meat-2', quantity: 12 }] },
        { items: [{ productId: 'fruit-1', quantity: 2 }] },
      ],
      favoriteProductIds: [],
      now: new Date('2026-08-31T00:00:00.000Z'),
    });

    expect(result.personalized).toBe(false);
    expect(result.categoryOrder[0]).toBe('meat');
    expect(result.rankedProducts[0].productId).toBe('meat-2');
  });

  it('does not recommend out-of-stock products', () => {
    const result = rankPersonalizedProducts({
      products,
      userOrders: [{ items: [{ productId: 'drink-1', quantity: 50 }] }],
      globalOrders: [],
      favoriteProductIds: ['drink-1'],
    });

    expect(
      result.rankedProducts.some((product) => product.productId === 'drink-1'),
    ).toBe(false);
  });
});
