'use client';

import * as React from 'react';
import ReactMarkdown, { type Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { visit } from 'unist-util-visit';
import type { Root, RootContent } from 'mdast';
import 'katex/dist/katex.min.css';

import { cn } from '@/lib/utils';

export interface MarkdownProps extends Options {
  className?: string;
}

/** 让单个换行渲染为 <br>（soft break → hard break），段落 / 列表 / 代码块不受影响 */
function remarkBreaks() {
  return (tree: Root) => {
    visit(tree, 'text', (node, index, parent) => {
      if (!parent || typeof index !== 'number') return;
      if (!node.value.includes('\n')) return;
      const parts = node.value.split('\n');
      const replacement: RootContent[] = [];
      parts.forEach((part, partIndex) => {
        if (partIndex > 0) replacement.push({ type: 'break' });
        if (part) replacement.push({ type: 'text', value: part });
      });
      parent.children.splice(index, 1, ...replacement);
    });
  };
}

/**
 * 支持写作工具栏的字号标记：[文字]{.small} / {.medium} / {.large}
 * 转成特殊 href 的 link 节点，由下方 a 渲染器输出 <span>（不引入裸 HTML，保持 XSS 安全）。
 */
const SIZE_LINK_PREFIX = '#md-size-';

function remarkInlineSize() {
  return (tree: Root) => {
    const pattern = /\[([^\]\n]+)\]\{\.(small|medium|large)\}/g;
    visit(tree, 'text', (node, index, parent) => {
      if (!parent || typeof index !== 'number') return;
      if (
        parent.type === 'link' ||
        parent.type === 'linkReference'
      ) {
        return;
      }
      if (!node.value.includes(']{.')) return;

      const replacement: RootContent[] = [];
      let last = 0;
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null = pattern.exec(node.value);
      while (match !== null) {
        if (match.index > last) {
          replacement.push({
            type: 'text',
            value: node.value.slice(last, match.index),
          });
        }
        replacement.push({
          type: 'link',
          url: `${SIZE_LINK_PREFIX}${match[2]}`,
          title: null,
          children: [{ type: 'text', value: match[1] }],
        });
        last = match.index + match[0].length;
        match = pattern.exec(node.value);
      }
      if (last === 0) return;
      if (last < node.value.length) {
        replacement.push({ type: 'text', value: node.value.slice(last) });
      }
      parent.children.splice(index, 1, ...replacement);
    });
  };
}

const defaultComponents: NonNullable<Options['components']> = {
  a: ({ className, href, children, ...props }) => {
    if (
      href === `${SIZE_LINK_PREFIX}small` ||
      href === `${SIZE_LINK_PREFIX}medium` ||
      href === `${SIZE_LINK_PREFIX}large`
    ) {
      const size = href.slice(SIZE_LINK_PREFIX.length);
      return (
        <span className={cn('article-inline-size', `article-size-${size}`)}>
          {children}
        </span>
      );
    }
    return (
      <a
        className={cn(className)}
        href={href}
        rel={props.rel ?? 'noreferrer'}
        target={props.target ?? '_blank'}
        {...props}
      >
        {children}
      </a>
    );
  },
  img: ({ className, alt, ...props }) => (
    <img className={cn(className)} alt={alt ?? ''} {...props} />
  ),
};

export function Markdown({
  className,
  remarkPlugins,
  rehypePlugins,
  components,
  ...props
}: MarkdownProps) {
  return (
    <div className={cn('prose max-w-none dark:prose-invert', className)}>
      <ReactMarkdown
        remarkPlugins={[
          remarkMath,
          remarkGfm,
          remarkInlineSize,
          remarkBreaks,
          ...(remarkPlugins ?? []),
        ]}
        rehypePlugins={[
          [rehypeKatex, { throwOnError: false, strict: false, errorColor: '#b91c1c' }],
          ...(rehypePlugins ?? []),
        ]}
        components={{ ...defaultComponents, ...components }}
        {...props}
      />
    </div>
  );
}
