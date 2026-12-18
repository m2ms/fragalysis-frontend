import { memo, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { refreshQualityStatuses } from './api/apiActions';

export const QualityStatusService = memo(() => {
  const dispatch = useDispatch();
  const targetId = useSelector(state => state.apiReducers.target_on);

  useEffect(() => {
    if (targetId == null) return undefined;
    const refresh = () => dispatch(refreshQualityStatuses());
    refresh();
    const interval = setInterval(refresh, 600000);
    return () => {
      clearInterval(interval);
    };
  }, [dispatch, targetId]);

  return null;
});
