'use client';
import { useRef, useState } from 'react';

export default function Gallery({ items, className, captions }) {
  const box = useRef(null);
  const [current, setCurrent] = useState(null);
  const open = item => { setCurrent(item); box.current.showModal(); };
  const thumb = item => (
    <button type="button" className="thumb" onClick={() => open(item)} aria-label={item.alt}>
      <img src={item.src} alt={item.alt} width="1080" height="720" />
    </button>
  );
  return (
    <>
      <div className={className}>
        {items.map(item => captions
          ? <figure key={item.src}>{thumb(item)}<figcaption>{item.alt}</figcaption></figure>
          : <span key={item.src}>{thumb(item)}</span>)}
      </div>
      <dialog ref={box} className="zoom" onClick={() => box.current.close()}>
        <button type="button" className="x" aria-label="×">×</button>
        {current && <img src={current.src} alt={current.alt} />}
      </dialog>
    </>
  );
}
