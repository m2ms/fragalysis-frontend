import React from 'react';
import { act, render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, legacy_createStore } from 'redux';
import { thunk } from 'redux-thunk';
import apiReducers from '../../../../../reducers/api/apiReducers';
import { addQualityStatus, resetTargetState, setTargetOn } from '../../../../../reducers/api/actions';
import { api } from '../../../../../utils/api';
import { refreshQualityStatuses } from './api/apiActions';
import { QualityStatusService } from './QualityStatusService';

jest.mock('../../../../../utils/api', () => ({ api: jest.fn(), METHOD: { GET: 'GET' } }));
jest.mock('../../../../routes/constants', () => ({ base_url: '' }));

const createStore = () => {
  api.mockReset();
  return legacy_createStore(combineReducers({ apiReducers }), applyMiddleware(thunk));
};
const response = (target, results) => ({ data: { target_id: target, results } });
const status = { id: 1, site_observation: 10, main_status: true, status: 'GOOD' };
const requests = () => api.mock.calls.map(([request]) => request.url);

describe('target grade refresh', () => {
  it('starts on target selection, polls only that target every ten minutes and stops on reset', async () => {
    expect.hasAssertions();
    jest.useFakeTimers();
    try {
      const store = createStore();
      const grades = () => store.getState().apiReducers.quality_statuses;
      const first = '/api/targets/1/review-grades/';
      const second = '/api/targets/2/review-grades/';
      api
        .mockResolvedValueOnce(response(1, [status]))
        .mockResolvedValueOnce(response(1, []))
        .mockResolvedValueOnce(response(2, [status]));
      render(
        <Provider store={store}>
          <QualityStatusService />
        </Provider>
      );
      await store.dispatch(refreshQualityStatuses());
      expect(requests()).toStrictEqual([]);
      await act(async () => store.dispatch(setTargetOn(1)));
      expect(requests()).toStrictEqual([first]);
      expect(grades()).toStrictEqual([status]);
      await act(async () => store.dispatch(setTargetOn(1)));
      await act(async () => jest.advanceTimersByTime(600000));
      expect(requests()).toStrictEqual([first, first]);
      expect(grades()).toStrictEqual([]);
      await act(async () => store.dispatch(setTargetOn(2)));
      expect(requests()).toStrictEqual([first, first, second]);
      expect(grades()).toStrictEqual([status]);
      act(() => store.dispatch(resetTargetState()));
      await act(async () => jest.advanceTimersByTime(600000));
      expect(grades()).toStrictEqual([]);
      expect(requests()).toStrictEqual([first, first, second]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('discards a late response as soon as the target changes, before the next poll starts', async () => {
    expect.hasAssertions();
    const store = createStore();
    store.dispatch(setTargetOn(1));
    api.mockResolvedValueOnce(response(1, [status]));
    const pending = store.dispatch(refreshQualityStatuses());
    store.dispatch(setTargetOn(2));
    await pending;
    expect(store.getState().apiReducers.quality_statuses).toStrictEqual([]);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('rereads after a concurrent save and keeps the last good history if the next refresh fails', async () => {
    expect.hasAssertions();
    const store = createStore();
    store.dispatch(setTargetOn(1));
    const saved = { ...status, id: 2, main_status: false, status: 'BAD' };
    api.mockResolvedValueOnce(response(1, [status])).mockResolvedValueOnce(response(1, [saved, status]));
    const pending = store.dispatch(refreshQualityStatuses());
    store.dispatch(addQualityStatus(saved));
    await pending;
    expect(api).toHaveBeenCalledTimes(2);
    const history = store.getState().apiReducers.quality_statuses;
    expect(history).toStrictEqual([saved, status]);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      api.mockResolvedValueOnce(response(2, []));
      await store.dispatch(refreshQualityStatuses());
      expect(warn).toHaveBeenCalledWith('Unable to refresh quality statuses', expect.any(Error));
      expect(store.getState().apiReducers.quality_statuses).toBe(history);
    } finally {
      warn.mockRestore();
    }
  });
});
