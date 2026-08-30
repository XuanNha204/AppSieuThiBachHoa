import { EmbeddingService } from './embedding.service';

describe('EmbeddingService', () => {
  const service = new EmbeddingService();

  it('creates a normalized 768-dimensional local vector', async () => {
    const vector = await service.generateEmbedding('Rau muống tươi');
    const magnitude = Math.sqrt(
      vector.reduce((sum, value) => sum + value * value, 0),
    );

    expect(vector).toHaveLength(768);
    expect(magnitude).toBeCloseTo(1, 10);
  });

  it('normalizes Vietnamese diacritics deterministically', async () => {
    const withDiacritics = await service.generateEmbedding('Rau muống tươi');
    const withoutDiacritics = await service.generateEmbedding('rau muong tuoi');

    expect(withDiacritics).toEqual(withoutDiacritics);
  });
});
