'use strict';

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/saved-translations/save-sign',
      handler: 'saved-translation.saveSign',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/saved-translations/list-all',
      handler: 'saved-translation.listAll',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/saved-translations/reprocess-pending',
      handler: 'saved-translation.reprocessPending',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/saved-translations/delete-sign',
      handler: 'saved-translation.deleteSign',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/saved-translations/delete-word',
      handler: 'saved-translation.deleteWord',
      config: {
        auth: false,
        policies: [],
        middlewares: [],
      },
    },
  ],
};
