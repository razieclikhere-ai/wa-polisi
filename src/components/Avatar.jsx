import React from 'react';

export default function Avatar({ src, fallback, bg = '#1B365D', size = 48, border = 'none', style = {} }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: bg,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        border,
        ...style,
      }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.5) }}>{fallback}</span>
      )}
    </div>
  );
}
