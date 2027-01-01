import { createContext, useContext } from 'react';

import { api } from './api';

/** Where editors send files: to the house, unless they're inside a provider that says otherwise. */
export type Uploads = Pick<typeof api, 'uploadImage' | 'uploadSong'>;

const UploadsContext = createContext<Uploads>(api);
export const UploadsProvider = UploadsContext.Provider;
export const useUploads = () => useContext(UploadsContext);
