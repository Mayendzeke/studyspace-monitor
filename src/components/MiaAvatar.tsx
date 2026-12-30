import type { CSSProperties } from 'react';

type MiaAvatarProps = {
  size?: number;
  className?: string;
};

/** Shared MIΛ identity mark: a graduate silhouette wearing a mortarboard. */
export default function MiaAvatar({ size = 28, className }: MiaAvatarProps) {
  const style: CSSProperties = {
    width: size,
    height: size,
    flex: '0 0 auto',
    objectFit: 'contain',
  };

  return (
    <img
      src={import.meta.env.BASE_URL + 'mia-graduate-avatar.svg'}
      className={['mia-avatar-image', className].filter(Boolean).join(' ')}
      alt=""
      aria-hidden="true"
      draggable={false}
      width={size}
      height={size}
      style={style}
    />
  );
}
