import React from 'react';
import { LuqmaMark } from './Icons';

interface WrappedBoxProps {
  dedication: string;
}

export const WrappedBox: React.FC<WrappedBoxProps> = ({ dedication }) => (
  <div className="luq-wrapped">
    <div className="luq-package">
      <div className="luq-ribbon" />
      <div className="luq-stamp">
        <span className="luq-box-mark">
          <LuqmaMark />
          Luqayma
        </span>
        <small>Crafted for Sharing</small>
      </div>
      <div className="luq-knot" aria-hidden="true">
        &#9825;
      </div>
    </div>
    <div className="luq-gift-card">
      <b>From the Heart</b>
      <span>{dedication.trim() || 'The sweetest moments are shared together.'}</span>
    </div>
  </div>
);
