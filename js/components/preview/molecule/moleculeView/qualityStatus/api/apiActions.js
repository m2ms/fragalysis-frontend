import { addQualityStatus, setQualityStatuses } from '../../../../../../reducers/api/actions';
import { DJANGO_CONTEXT } from '../../../../../../utils/djangoContext';
import { loadReviewGrades } from '../../../../review/reviewDataApi';
import { postQualityStatuse } from './api';

// An export can finish while the periodic status read is still in flight.
const latestReads = new WeakMap();
export const refreshQualityStatuses = () => async (dispatch, getState) => {
  const targetId = getState().apiReducers.target_on;
  if (targetId == null) return;
  const request = {};
  latestReads.set(getState, request);
  const current = () => latestReads.get(getState) === request && getState().apiReducers.target_on === targetId;
  try {
    while (current()) {
      const before = getState().apiReducers.quality_statuses;
      const statuses = await loadReviewGrades(targetId);
      if (!current()) return;
      // A review may have been saved while the target request was in flight.
      if (before !== getState().apiReducers.quality_statuses) continue;
      // The endpoint returns the full history in descending timestamp and ID order.
      dispatch(setQualityStatuses(statuses));
      return;
    }
  } catch (error) {
    if (current()) console.warn('Unable to refresh quality statuses', error);
  } finally {
    if (latestReads.get(getState) === request) latestReads.delete(getState);
  }
};

export const addQualityStatusAction = status => (dispatch, getState) => {
  dispatch(addQualityStatus(status));
};

export const addMainStatus = data => async (dispatch, getState) => {
  const dataWithMainStatus = { ...data, user: DJANGO_CONTEXT.pk, main_status: true, comment: 'Main status change' };
  const status = await postQualityStatuse(dataWithMainStatus);
  dispatch(addQualityStatusAction(status));
  return status;
};

export const addPeerReviewStatus = data => async (dispatch, getState) => {
  const dataWithPeerReviewStatus = { ...data, user: DJANGO_CONTEXT.pk, main_status: false };
  const status = await postQualityStatuse(dataWithPeerReviewStatus);
  dispatch(addQualityStatusAction(status));
  return status;
};
