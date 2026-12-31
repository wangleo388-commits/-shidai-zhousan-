'use client';

import * as React from 'react';
import ReactMarkdown, { type Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';
import type { Root, RootContent } from 'mdast';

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

const defaultComponents: NonNullable<Options['components']> = {
  a: ({ className, href, ...props }) => (
    <a
      className={cn(className)}
      href={href}
      rel={props.rel ?? 'noreferrer'}
      target={props.target ?? '_blank'}
      {...props}
    />
  ),
  img: ({ className, alt, ...props }) => (
    <img className={cn(className)} alt={alt ?? ''} {...props} />
  ),
};

export function Markdown({
  className,
  remarkPlugins,
  components,
  ...props
}: MarkdownProps) {
  return (
    <div className={cn('prose max-w-none dark:prose-invert', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks, ...(remarkPlugins ?? [])]}
        components={{ ...defaultComponents, ...components }}
        {...props}
      />
    </div>
  );
}
