import { api } from '../../../utils/api';
import { loadReviewGrades, loadReviewScoreData } from './reviewDataApi';

jest.mock('../../../utils/api', () => ({ api: jest.fn(), METHOD: { GET: 'GET' } }));
jest.mock('../../routes/constants', () => ({ base_url: 'https://example.test' }));

const definitions = [
  { id: 7, result_property: 'Energy', data_type: 'float', unit: 'kcal/mol' },
  { id: 8, result_property: 'Energy', data_type: 'float', unit: 'kJ/mol' }
];
const scores = () => loadReviewScoreData({ targetId: '42' });
const grades = () => loadReviewGrades(42);

describe('target review reads', () => {
  it('gets definitions and every observation and compound measurement in one request', async () => {
    expect.hasAssertions();
    api.mockReset();
    const records = Array.from({ length: 5001 }, (_, id) => ({
      id: id + 1,
      site_observation: id + 1,
      computed_set: 12,
      result_property: 7,
      float_value: id
    }));
    records.push(
      { id: 5002, site_observation: 1, computed_set: 13, result_property: 7, float_value: null },
      { id: 5003, site_observation: null, compound: 6, result_property: 8, raw_value: '>2', numeric_modifier: '>' },
      { id: 5004, site_observation: 2, computed_set: null, result_property: 7, raw_value: '?', parsing_error: true }
    );
    api.mockResolvedValueOnce({ data: { target_id: 42, definitions, records } });

    expect(await scores()).toStrictEqual({ definitions, records });
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://example.test/api/targets/42/review-scores/', method: 'GET' })
    );
  });

  it('reads grades independently and preserves newest-first history, including ties and automatic statuses', async () => {
    expect.hasAssertions();
    api.mockReset();
    const timestamp = '2026-12-08T09:00:00Z';
    const results = [
      { id: 3, site_observation: 1, status: 'BAD', user: 8, main_status: false, timestamp, comment: 'Check' },
      { id: 2, site_observation: 1, status: 'GOOD', user: 7, main_status: true, timestamp },
      { id: 1, site_observation: 2, status: 'NONE', user: null, auto_assigned: true, timestamp }
    ];
    api.mockResolvedValueOnce({ data: { target_id: 42, results } });

    expect(await grades()).toStrictEqual(results);
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://example.test/api/targets/42/review-grades/', method: 'GET' })
    );
  });

  it('accepts empty collections and definitions with no scores', async () => {
    expect.hasAssertions();
    api.mockReset();
    api
      .mockResolvedValueOnce({ data: { target_id: 42, definitions: [], records: [] } })
      .mockResolvedValueOnce({ data: { target_id: 42, definitions, records: [] } })
      .mockResolvedValueOnce({ data: { target_id: 42, results: [] } });
    expect(await scores()).toStrictEqual({ definitions: [], records: [] });
    expect(await scores()).toStrictEqual({ definitions, records: [] });
    expect(await grades()).toStrictEqual([]);
    expect(api).toHaveBeenCalledTimes(3);
  });

  it.each([
    [scores, { target_id: 43, definitions, records: [] }],
    [scores, { target_id: 42, records: [] }],
    [scores, { target_id: 42, definitions, records: null }],
    [scores, { target_id: 42, definitions, records: [], next: '/page2' }],
    [grades, { target_id: 43, results: [] }],
    [grades, { results: [] }],
    [grades, { target_id: 42, results: {} }],
    [grades, { target_id: 42, results: [], next: '/page2' }]
  ])('rejects invalid %p data without requesting another page (%#)', async (read, data) => {
    expect.hasAssertions();
    api.mockReset();
    api.mockResolvedValueOnce({ data });
    await expect(read()).rejects.toThrow(/Invalid/);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it.each([scores, grades])(
    'propagates %p failures without falling back to unscoped or per-design reads',
    async read => {
      expect.hasAssertions();
      api.mockReset();
      const error = new Error('Target not found');
      api.mockRejectedValueOnce(error);
      await expect(read()).rejects.toBe(error);
      expect(api).toHaveBeenCalledTimes(1);
    }
  );
});
