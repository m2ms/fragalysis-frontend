import { api, METHOD } from '../../../../../../utils/api';
import { base_url } from '../../../../../routes/constants';

export const getQualityStatusPages = async (observationId, active = () => true) => {
  if (observationId == null) return [];
  let url = `${base_url}/api/site_observation_quality/?site_observation=${encodeURIComponent(observationId)}`;
  const records = new Map();
  const pages = new Set();
  while (url && active()) {
    if (pages.has(url)) throw new Error('Repeated status history page.');
    pages.add(url);
    const { data } = await api({ url, method: METHOD.GET });
    if (!active()) return [];
    if (!Array.isArray(data?.results)) throw new Error('Invalid status history.');
    for (const record of data.results) {
      if (record.site_observation === observationId) records.set(record.id, record);
    }
    url = data.next;
  }
  return [...records.values()];
};

export const postQualityStatuse = async data => {
  return api({
    url: `${base_url}/api/site_observation_quality/`,
    method: METHOD.POST,
    data: data
  })
    .then(resp => {
      return resp.data;
    })
    .catch(err => {
      console.log('error posting site_observation_quality', err);
      return [];
    });
};
