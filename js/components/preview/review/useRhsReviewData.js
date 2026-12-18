import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { createRhsReviewItems } from '../molecule/utils/rhsObservations';
import { createReviewDataSelector } from './reviewDataModel';
import { loadReviewScoreData } from './reviewDataApi';
import { useReviewScores } from './ReviewScoreContext';

const EMPTY_DATA = { definitions: [], records: [] };

export const useReviewDataModel = (data, enabled = true) => {
  const targetId = useSelector(state => state.apiReducers.target_on);
  const selector = useMemo(createReviewDataSelector, []);
  const [response, setResponse] = useState(null);
  const [retry, setRetry] = useState(0);
  const reloadScores = useCallback(() => setRetry(value => value + 1), []);
  // The target response already includes every design, irrespective of filtering, grouping or scroll position.
  const hasDesigns = data.observations.length > 0;
  const request = useMemo(() => (enabled && targetId != null && hasDesigns ? { targetId, retry } : null), [
    enabled,
    targetId,
    hasDesigns,
    retry
  ]);
  useEffect(() => {
    if (!request) return undefined;
    const source = axios.CancelToken.source();
    const publish = (data, error = null) => {
      if (!source.token.reason) setResponse({ request, data, error, status: error ? 'error' : 'ready' });
    };
    loadReviewScoreData({ targetId: request.targetId, cancelToken: source.token }).then(
      value => publish(value),
      error => publish(EMPTY_DATA, error.message || String(error))
    );
    return () => source.cancel();
  }, [request]);
  const current = response?.request === request ? response : null;
  const model = useSelector(state => selector(state, current?.data || EMPTY_DATA));
  return useMemo(
    () => ({
      ...model,
      scoreDataStatus: hasDesigns ? current?.status || 'loading' : 'ready',
      scoreDataError: current?.error || null,
      reloadScores
    }),
    [model, hasDesigns, current, reloadScores]
  );
};

export const useRhsReviewData = ({ data, reviewPoses }) => {
  const shared = useReviewScores();
  const fallback = useReviewDataModel(data, !shared);
  const model = shared || fallback;
  const items = useMemo(
    () => createRhsReviewItems(reviewPoses, data.datasetIdsByObservation).map(item => model.byId.get(item.id) || item),
    [model.byId, reviewPoses, data.datasetIdsByObservation]
  );
  return { ...model, items };
};
