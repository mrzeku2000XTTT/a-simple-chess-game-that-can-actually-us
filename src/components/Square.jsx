import React from 'react';

// A single board square rendered as a button for keyboard accessibility.
export default function Square({
  glyph,
  dark,
  selected,
  isLegal,
  isLast,
  isCheck,
  onClick,
  label,
}) {
  const classes = ['cx-square'];
  classes.push(dark ? 'cx-dark' : 'cx-light');
  if (selected) classes.push('cx-selected');
  if (isLast) classes.push('cx-last');
  if (isCheck) classes.push('cx-check');

  return (
    <button
      type="button"
      className={classes.join(' ')}
      onClick={onClick}
      aria-label={label}
    >
      {glyph ? <span className="cx-piece">{glyph}</span> : null}
      {isLegal ? (
        <span className={glyph ? 'cx-dot cx-dot-capture' : 'cx-dot'} />
      ) : null}
    </button>
  );
}
