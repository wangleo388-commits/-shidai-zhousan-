import type { AnchorHTMLAttributes, ReactNode } from 'react';

interface UniversalLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  children: ReactNode;
}

/**
 * 替代平台 UniversalLink：
 * 站内路径走普通 <a>，站外链接自动补 target/rel，避免被当成 in-app 链接。
 */
export const UniversalLink = ({
  to,
  children,
  ...rest
}: UniversalLinkProps) => {
  const isExternal = /^https?:\/\//i.test(to);
  return (
    <a
      href={to}
      {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...rest}
    >
      {children}
    </a>
  );
};

export default UniversalLink;
