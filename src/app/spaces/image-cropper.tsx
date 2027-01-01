import { useRef, useState } from 'react';
import { centerCrop, makeAspectCrop, ReactCrop, type PercentCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';

import { useUploads } from '../uploads';
import { cropImage } from './crop';
import styles from './spaces.module.css';

/** The biggest centred crop of a shape: what a tile of that shape shows of a picture. */
const visiblePart = (aspect: number, width: number, height: number) =>
  centerCrop(
    makeAspectCrop(width / height > aspect ? { unit: '%', height: 100 } : { unit: '%', width: 100 }, aspect, width, height),
    width,
    height,
  );

export function ImageCropper({
  url,
  tileAspect,
  onCropped,
  onCancel,
  onUploading,
  onError,
}: {
  url: string;
  /** The tile's width / height as it is on the page now. */
  tileAspect: number;
  onCropped: (url: string) => void;
  onCancel: () => void;
  onUploading: (uploading: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const { uploadImage } = useUploads();
  const image = useRef<HTMLImageElement>(null);
  const [crop, setCrop] = useState<PercentCrop>();
  const [matchTile, setMatchTile] = useState(true);
  const [busy, setBusy] = useState(false);

  const showTileShape = () => {
    const { width = 0, height = 0 } = image.current ?? {};
    if (width && height) setCrop(visiblePart(tileAspect, width, height));
  };

  const apply = async () => {
    if (!image.current || !crop?.width || !crop.height) return;
    setBusy(true);
    onUploading(true);
    onError(null);
    try {
      onCropped((await uploadImage(await cropImage(image.current, crop))).url);
    } catch (e) {
      onError(e);
      setBusy(false);
    }
    onUploading(false);
  };

  return (
    <>
      <ReactCrop
        className={styles.cropper}
        crop={crop}
        onChange={(_, percent) => setCrop(percent)}
        aspect={matchTile ? tileAspect : undefined}
        minWidth={20}
        minHeight={20}
        keepSelection
        ruleOfThirds
        disabled={busy}
      >
        <img ref={image} src={url} alt="" onLoad={showTileShape} />
      </ReactCrop>
      <div className={styles.colors}>
        <button type="button" className="btn btn-primary" onClick={apply} disabled={busy || !crop}>
          {busy ? 'Cropping…' : 'Apply crop'}
        </button>
        <button type="button" className="btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <label>
          <input
            type="checkbox"
            checked={matchTile}
            disabled={busy}
            onChange={(e) => {
              setMatchTile(e.target.checked);
              if (e.target.checked) showTileShape();
            }}
          />
          Keep the tile’s shape
        </label>
      </div>
      {url.endsWith('.gif') && <p className="muted">Cropping an animated GIF keeps only one frame.</p>}
    </>
  );
}
