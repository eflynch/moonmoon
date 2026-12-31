// Shared between the browser app and the Pages Functions API.

/** An uploaded image or song. */
export interface FileInfo {
  key: string;
  kind: 'image' | 'song';
  url: string;
  /** A song's title or file name; images have none. */
  name: string;
  size: number;
  uploadedAt: string;
  uploadedBy: string | null;
  /** Wiki pages and spaces whose current contents use this file. */
  usedOn: { path: string; title: string }[];
}
