import { api, METHOD } from '../../../utils/api';
import { base_url } from '../../routes/constants';

const readTargetReview = async (targetId, resource, cancelToken) => {
  const { data } = await api({
    url: `${base_url}/api/targets/${encodeURIComponent(targetId)}/${resource}/`,
    method: METHOD.GET,
    cancelToken
  });
  // Each response must cover the selected target in full before it can replace the current data.
  if (data?.target_id == null || String(data.target_id) !== String(targetId) || data.next || data.previous) {
    throw new Error(`Invalid target response for ${resource}`);
  }
  return data;
};

export const loadReviewScoreData = async ({ targetId, cancelToken }) => {
  const { definitions, records } = await readTargetReview(targetId, 'review-scores', cancelToken);
  if (!Array.isArray(definitions) || !Array.isArray(records)) throw new Error('Invalid Review score response');
  return { definitions, records };
};

export const loadReviewGrades = async targetId => {
  const { results } = await readTargetReview(targetId, 'review-grades');
  if (!Array.isArray(results)) throw new Error('Invalid Review grade response');
  return results;
};
