import React from 'react';

export const StarfieldBackground: React.FC = React.memo(() => {
  return (
    <div className="starfield-backdrop" aria-hidden="true">
      <div className="starfield-layer starfield-layer-far" />
      <div className="starfield-layer starfield-layer-mid" />
      <div className="starfield-layer starfield-layer-near" />
    </div>
  );
});
