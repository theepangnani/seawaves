import type { MDXComponents } from 'mdx/types';

/** Styles for content/*.mdx. Pages own the h1 (PageHeader), so content starts at h2. */
const components: MDXComponents = {
  h2: (props) => <h2 className="mt-10 mb-3 text-2xl first:mt-0" {...props} />,
  h3: (props) => <h3 className="mt-6 mb-2 text-xl first:mt-0" {...props} />,
  p: (props) => <p className="mb-4 max-w-prose" {...props} />,
  ul: (props) => <ul className="mb-4 grid max-w-prose list-disc gap-1 pl-5 marker:text-accent" {...props} />,
  ol: (props) => <ol className="mb-4 grid max-w-prose list-decimal gap-1 pl-5" {...props} />,
  a: (props) => <a className="text-link underline hover:text-link-hover" {...props} />,
};

export const useMDXComponents = (): MDXComponents => components;
