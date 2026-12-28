import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lightbox } from '../components/Lightbox';
import { imageAlt } from '../components/imageAlt';

/** Two columns of small copies (public/thumbs), landscape shots full width. Tap one for the full-size viewer. */
export function Gallery({ title, note, images, folder, alt, viewer }) {
  const [index, setIndex] = useState(null);
  const show = useCallback(
    (i) => {
      viewer.current = i !== null;
      setIndex(i);
    },
    [viewer]
  );
  const close = useCallback(() => {
    setIndex(null);
    // Let this key press finish before the story listens for keys again.
    setTimeout(() => (viewer.current = false));
  }, [viewer]);

  return (
    <section>
      {title && <h3>{title}</h3>}
      {note && <p className="note">{note}</p>}
      <div className="gallery">
        {images.map((image, i) => (
          <button key={image.name} type="button" className={image.width > image.height ? 'wide' : ''} onClick={() => show(i)}>
            <img
              src={encodeURI(`/thumbs/${folder}/${image.name}.webp`)}
              alt={imageAlt(images, i, alt)}
              width={image.width}
              height={image.height}
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>
      {index !== null &&
        createPortal(
          <Lightbox images={images} folder={folder} alt={alt} index={index} onChange={show} onClose={close} />,
          document.body
        )}
    </section>
  );
}
